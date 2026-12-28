import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  paystackFee,
  paystackFeesForPayments,
  sellsBelowCostAfterFees,
} from "@/lib/paystack-fees";
import { costInNgn, pricingFromRow, sellingPricePer1k, type ProviderPricing } from "@/lib/pricing";

async function assertAdmin(ctx: { supabase: any; userId: string }) {
  const { data, error } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (error || !data) throw new Error("Admin only");
}

async function audit(admin: any, adminId: string, action: string, entityType: string | null, entityId: string | null, details: any) {
  await admin.from("admin_audit_log").insert({
    admin_id: adminId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    details,
  });
}

// ---------- Dashboard stats ----------
export const getDashboardStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const weekAgo = new Date(now.getTime() - 7 * 864e5).toISOString();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

    const [orders, txns, settings, balance, users, paystackPayments] = await Promise.all([
      supabaseAdmin.from("orders").select("id,status,price,provider_cost_ngn,refunded_amount,service_id,created_at,services(name,platform)"),
      supabaseAdmin.from("transactions").select("type,amount,created_at"),
      supabaseAdmin.from("admin_settings").select("*").eq("id", 1).single(),
      supabaseAdmin.from("provider_balance_cache").select("*").eq("id", 1).single(),
      supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      (supabaseAdmin as any).from("paystack_payments").select("amount,status,paid_at,created_at").limit(5000),
    ]);

    const allOrders = orders.data ?? [];
    const bucket = (from: string) => allOrders.filter((o) => o.created_at >= from);

    // Revenue is the money kept after refunds. Cancelled and failed orders earn
    // nothing, and a partially refunded order earns only the part not refunded.
    const netRevenue = (o: any) => {
      if (o.status === "cancelled" || o.status === "failed") return 0;
      const price = Number(o.price || 0);
      const refunded = Number(o.refunded_amount || 0);
      return Math.max(0, +(price - refunded).toFixed(2));
    };
    const netCost = (o: any) =>
      o.status === "cancelled" || o.status === "failed" ? 0 : Number(o.provider_cost_ngn || 0);
    const sumRevenue = (arr: any[]) => arr.reduce((s, o) => s + netRevenue(o), 0);
    const sumCost = (arr: any[]) => arr.reduce((s, o) => s + netCost(o), 0);

    // Paystack's 1.5% wallet deposit charge is tracked separately and subtracted
    // once from profit. It is never mixed into the exchange rate or the price.
    const payments = (paystackPayments?.data ?? []) as any[];
    const withProfit = (arr: any[], from: string | null, to: string | null) => {
      const revenue = +sumRevenue(arr).toFixed(2);
      const cost = +sumCost(arr).toFixed(2);
      const fee = paystackFeesForPayments(payments, from, to);
      return { revenue, cost, fee, profit: +(revenue - cost - fee).toFixed(2), count: arr.length };
    };
    const totals = {
      today: withProfit(bucket(startOfDay), startOfDay, null),
      week: withProfit(bucket(weekAgo), weekAgo, null),
      month: withProfit(bucket(monthStart), monthStart, null),
      all: withProfit(allOrders, null, null),
    };

    const statusBreakdown = allOrders.reduce<Record<string, number>>((acc, o) => {
      acc[o.status] = (acc[o.status] || 0) + 1;
      return acc;
    }, {});

    // Top 5 services
    const serviceAgg = new Map<string, { name: string; volume: number; revenue: number }>();
    for (const o of allOrders) {
      const name = (o as any).services?.name || "Unknown";
      const cur = serviceAgg.get(o.service_id) ?? { name, volume: 0, revenue: 0 };
      cur.volume += 1;
      cur.revenue += netRevenue(o);
      serviceAgg.set(o.service_id, cur);
    }
    const topByRevenue = [...serviceAgg.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5);
    const topByVolume = [...serviceAgg.values()].sort((a, b) => b.volume - a.volume).slice(0, 5);

    // Signups
    const allUsers = users.data?.users ?? [];
    const newUsers = {
      today: allUsers.filter((u: any) => u.created_at >= startOfDay).length,
      week: allUsers.filter((u: any) => u.created_at >= weekAgo).length,
      month: allUsers.filter((u: any) => u.created_at >= monthStart).length,
      all: allUsers.length,
    };

    // Allocated Paystack fee by UTC day (1.5% of successful deposits that day).
    const paystackByDay = new Map<string, number>();
    for (const p of payments) {
      if (String(p.status ?? "").toLowerCase() !== "success") continue;
      const stamp = String(p.paid_at ?? p.created_at ?? "").slice(0, 10);
      if (!stamp) continue;
      paystackByDay.set(stamp, (paystackByDay.get(stamp) ?? 0) + Number(p.amount || 0));
    }

    // 30-day daily series
    const days: { date: string; revenue: number; cost: number; fee: number; profit: number }[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 864e5);
      const key = d.toISOString().slice(0, 10);
      const dayOrders = allOrders.filter((o) => o.created_at.slice(0, 10) === key);
      const revenue = +sumRevenue(dayOrders).toFixed(2);
      const cost = +sumCost(dayOrders).toFixed(2);
      const fee = paystackFee(paystackByDay.get(key) ?? 0);
      days.push({ date: key, revenue, cost, fee, profit: +(revenue - cost - fee).toFixed(2) });
    }

    return {
      totals,
      statusBreakdown,
      topByRevenue,
      topByVolume,
      newUsers,
      series: days,
      balance: balance.data ?? null,
      settings: settings.data ?? null,
      txnCount: (txns.data ?? []).length,
    };
  });

// ---------- Orders list (admin, paginated) ----------
export const listAllOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { status?: string; search?: string; from?: string; to?: string; page?: number; pageSize?: number } = {}) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const page = Math.max(1, data.page ?? 1);
    const pageSize = Math.min(200, data.pageSize ?? 50);
    let q = supabaseAdmin.from("orders").select("*, services(name,platform,provider_service_id,provider_price_usd)", { count: "exact" })
      .order("created_at", { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1);
    if (data.status) q = q.eq("status", data.status as any);
    if (data.from) q = q.gte("created_at", data.from);
    if (data.to) q = q.lte("created_at", data.to);
    if (data.search) {
      // An order id is a UUID; anything else is searched inside the order link. The text is passed as a
      // value (never glued into the filter), so odd characters cannot change the query.
      const term = String(data.search).trim().slice(0, 200);
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(term);
      if (isUuid) q = q.eq("id", term);
      else if (term) q = q.ilike("link", `%${term.replace(/[\\%_]/g, "\\$&")}%`);
    }
    const { data: rows, error, count } = await q;
    if (error) throw new Error(error.message);

    // Attach customer emails
    const userIds = [...new Set((rows ?? []).map((r) => r.user_id))];
    let emailMap: Record<string, string> = {};
    if (userIds.length) {
      const { data: users } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      emailMap = Object.fromEntries((users?.users ?? []).map((u: any) => [u.id, u.email]));
    }
    return {
      rows: (rows ?? []).map((r) => ({ ...r, customer_email: emailMap[r.user_id] ?? r.user_id })),
      count: count ?? 0,
    };
  });

export const getOrderDetail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { orderId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order, error } = await supabaseAdmin.from("orders").select("*, services(*)").eq("id", data.orderId).single();
    if (error) throw new Error(error.message);
    const { data: users } = await supabaseAdmin.auth.admin.getUserById(order.user_id);
    // Saved rate snapshot for this order (rate used, USD price, NGN price, cost, profit).
    const { data: fxRow } = await (supabaseAdmin as any)
      .from("webhook_events")
      .select("payload, created_at")
      .eq("provider", "order-fx")
      .eq("reference", String(data.orderId))
      .eq("event_type", "order_fx_snapshot")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return { order, customer: users?.user, fxSnapshot: fxRow?.payload ?? null };
  });

export const adminOrderAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { orderId: string; action: "refund" | "cancel_refund" | "mark_complete" | "add_note" | "resync"; reason?: string; note?: string }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    if (data.action === "refund" || data.action === "cancel_refund") {
      const { data: res, error } = await supabaseAdmin.rpc("admin_refund_order", { p_admin_id: context.userId, p_order_id: data.orderId, p_reason: data.reason ?? "Admin refund" });
      if (error) throw new Error(error.message);
      await audit(supabaseAdmin, context.userId, data.action, "order", data.orderId, { reason: data.reason });
      return { ok: true, order: res };
    }

    if (data.action === "mark_complete") {
      throw new Error("Completed status is set only after the supplier confirms it. Use Resync status instead.");
    }

    if (data.action === "add_note") {
      const { data: existing } = await supabaseAdmin.from("orders").select("admin_notes").eq("id", data.orderId).single();
      const merged = ((existing?.admin_notes ?? "") + `\n[${new Date().toISOString()}] ${data.note ?? ""}`).trim();
      const { error } = await supabaseAdmin.from("orders").update({ admin_notes: merged }).eq("id", data.orderId);
      if (error) throw new Error(error.message);
      await audit(supabaseAdmin, context.userId, "add_note", "order", data.orderId, { note: data.note });
      return { ok: true };
    }

    if (data.action === "resync") {
      const { callProvider } = await import("@/lib/providers/provider.server");
      const { data: order } = await supabaseAdmin.from("orders").select("*").eq("id", data.orderId).single();
      if (!order?.provider_order_id) throw new Error("Order has no provider reference");
      const res = await callProvider(String(order.provider ?? "n1panel"), { action: "status", order: order.provider_order_id });
      await supabaseAdmin.from("orders").update({ provider_raw: res }).eq("id", data.orderId);
      const { applyStatusUpdate } = await import("@/lib/smm.functions");
      await applyStatusUpdate(supabaseAdmin, order, res);
      await audit(supabaseAdmin, context.userId, "resync_order", "order", data.orderId, res);
      return { ok: true, providerStatus: res };
    }

    throw new Error("Unknown action");
  });

// ---------- Customers ----------
export const listCustomers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: users } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const list = users?.users ?? [];
    const [{ data: wallets }, { data: orders }, { data: profiles }] = await Promise.all([
      supabaseAdmin.from("wallets").select("user_id,balance"),
      supabaseAdmin.from("orders").select("user_id,price,status"),
      supabaseAdmin.from("customer_profiles").select("*"),
    ]);
    const walletMap = new Map((wallets ?? []).map((w) => [w.user_id, Number(w.balance)]));
    const profileMap = new Map((profiles ?? []).map((p) => [p.user_id, p]));
    const orderAgg = new Map<string, { count: number; spent: number }>();
    for (const o of orders ?? []) {
      const cur = orderAgg.get(o.user_id) ?? { count: 0, spent: 0 };
      cur.count += 1;
      cur.spent += Number(o.price);
      orderAgg.set(o.user_id, cur);
    }
    return list.map((u: any) => ({
      id: u.id,
      email: u.email,
      created_at: u.created_at,
      wallet_balance: walletMap.get(u.id) ?? 0,
      total_orders: orderAgg.get(u.id)?.count ?? 0,
      total_spent: orderAgg.get(u.id)?.spent ?? 0,
      status: profileMap.get(u.id)?.status ?? "active",
    }));
  });

export const getCustomerDetail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: user }, { data: wallet }, { data: orders }, { data: funding }, { data: profile }] = await Promise.all([
      supabaseAdmin.auth.admin.getUserById(data.userId),
      supabaseAdmin.from("wallets").select("*").eq("user_id", data.userId).maybeSingle(),
      supabaseAdmin.from("orders").select("*, services(name,platform)").eq("user_id", data.userId).order("created_at", { ascending: false }),
      supabaseAdmin.from("funding_requests").select("*").eq("user_id", data.userId).order("created_at", { ascending: false }),
      supabaseAdmin.from("customer_profiles").select("*").eq("user_id", data.userId).maybeSingle(),
    ]);
    return { user: user?.user, wallet, orders: orders ?? [], funding: funding ?? [], profile };
  });

export const adjustWallet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string; amount: number; reason: string }) => {
    if (!d.reason || d.reason.trim().length < 3) throw new Error("Reason required (min 3 chars)");
    if (!Number.isFinite(d.amount) || d.amount === 0) throw new Error("Amount required");
    return d;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: wallet, error } = await supabaseAdmin.rpc("admin_adjust_wallet", {
      p_admin_id: context.userId,
      p_user_id: data.userId,
      p_amount: data.amount,
      p_reason: data.reason,
    });
    if (error) throw new Error(error.message);
    return { ok: true, wallet };
  });

export const setCustomerStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string; status: "active" | "suspended" | "banned"; reason?: string }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("customer_profiles").upsert({
      user_id: data.userId,
      status: data.status,
      notes: data.reason,
      updated_at: new Date().toISOString(),
    });
    await audit(supabaseAdmin, context.userId, "set_customer_status", "user", data.userId, { status: data.status, reason: data.reason });
    return { ok: true };
  });

// ---------- Services (admin) ----------
export const listAllServicesAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: services }, { data: settings }] = await Promise.all([
      supabaseAdmin.from("services").select("*").order("platform").order("name"),
      supabaseAdmin.from("app_settings").select("*").eq("id", 1).single(),
    ]);
    return { services: services ?? [], settings };
  });

export const updateServicePrice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { serviceId: string; pricePerUnit: number; isActive?: boolean }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const upd: any = { price_per_unit: data.pricePerUnit, price_is_manual: true };
    if (typeof data.isActive === "boolean") upd.is_active = data.isActive;
    const { error } = await supabaseAdmin.from("services").update(upd).eq("id", data.serviceId);
    if (error) throw new Error(error.message);
    await audit(supabaseAdmin, context.userId, "update_service_price", "service", data.serviceId, upd);
    return { ok: true };
  });

export const bulkMarkupCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { platform: string; markupPct: number }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: services } = await supabaseAdmin.from("services").select("id,price_per_unit").eq("platform", data.platform);
    for (const s of services ?? []) {
      const newPrice = +(Number(s.price_per_unit) * (1 + data.markupPct / 100)).toFixed(4);
      await supabaseAdmin.from("services").update({ price_per_unit: newPrice, price_is_manual: true }).eq("id", s.id);
    }
    await audit(supabaseAdmin, context.userId, "bulk_markup", "platform", data.platform, { markupPct: data.markupPct, count: services?.length ?? 0 });
    return { ok: true, updated: services?.length ?? 0 };
  });

// ---------- Provider: balance + catalog sync ----------
export const refreshProviderBalance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { callProvider } = await import("@/lib/providers/provider.server");
    try {
      const res = await callProvider("n1panel", { action: "balance" });
      const usd = Number(res.balance ?? 0);
      const currency = String(res.currency ?? "USD").toUpperCase();
      const { data: provider } = await supabaseAdmin.from("providers").select("fx_rate_to_ngn").eq("code", "n1panel").maybeSingle();
      const fxRate = Number((provider as any)?.fx_rate_to_ngn ?? 1500);
      const ngn = currency === "NGN" ? usd : usd * fxRate;
      await supabaseAdmin.from("providers").update({
        balance: usd, balance_currency: currency, balance_updated_at: new Date().toISOString(),
      }).eq("code", "n1panel");
      await supabaseAdmin.from("provider_balance_cache").update({
        balance_usd: usd, balance_ngn: ngn, currency, fetched_at: new Date().toISOString(), error: null,
      }).eq("id", 1);
      return { ok: true, balance_usd: usd, balance_ngn: ngn };
    } catch (e: any) {
      await supabaseAdmin.from("provider_balance_cache").update({ error: e.message, fetched_at: new Date().toISOString() }).eq("id", 1);
      throw new Error(e.message);
    }
  });

export const resyncCatalog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { callProvider } = await import("@/lib/providers/provider.server");
    const list = await callProvider("n1panel", { action: "services" });
    if (!Array.isArray(list)) throw new Error("Provider did not return a list");
    let changed = 0;
    for (const s of list) {
      const providerId = String(s.service ?? s.id ?? "");
      if (!providerId) continue;
      const rateUsd = Number(s.rate ?? 0); // per 1000 in USD
      const { data: existing } = await supabaseAdmin.from("services").select("id,provider_price_usd").eq("provider_service_id", providerId).maybeSingle();
      if (existing) {
        const priceChanged = Number(existing.provider_price_usd ?? 0) !== rateUsd;
        await supabaseAdmin.from("services").update({
          provider_price_usd: rateUsd,
          previous_provider_price_usd: priceChanged ? existing.provider_price_usd : null,
          price_changed_at: priceChanged ? new Date().toISOString() : null,
          min_quantity: Number(s.min ?? 1),
          max_quantity: Number(s.max ?? 100000),
        }).eq("id", existing.id);
        if (priceChanged) changed += 1;
      }
    }
    await audit(supabaseAdmin, context.userId, "resync_catalog", "services", null, { total: list.length, priceChanged: changed });
    return { ok: true, total: list.length, priceChanged: changed };
  });

/**
 * Scan the active catalogue for services that would sell below their supplier
 * acquisition cost after the 1.5% Paystack fee is applied.
 */
async function findBelowCostServices(db: any): Promise<{ count: number; rows: any[] }> {
  try {
    const { data: settings } = await db
      .from("app_settings")
      .select("markup_percent")
      .eq("id", 1)
      .maybeSingle();
    const fallback = Number(settings?.markup_percent ?? 0.15);
    const { data: provRows } = await db
      .from("providers")
      .select("code, markup_percent, markup_percent_high, markup_threshold_ngn, currency, fx_rate_to_ngn");
    const pricing = new Map<string, ProviderPricing>();
    for (const r of (provRows ?? []) as any[]) pricing.set(String(r.code), pricingFromRow(r, fallback));

    const specs: any[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db
        .from("provider_services")
        .select("provider, service_id, cost_per_1k")
        .range(from, from + 999);
      if (error || !data?.length) break;
      specs.push(...data);
      if (data.length < 1000) break;
    }
    const products: any[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db
        .from("products")
        .select("id, display_name, platform, provider, provider_service_id, price_override_per_1k")
        .eq("is_active", true)
        .range(from, from + 999);
      if (error || !data?.length) break;
      products.push(...data);
      if (data.length < 1000) break;
    }
    const specMap = new Map<string, any>();
    for (const row of specs) specMap.set(`${row.provider}::${row.service_id}`, row);

    let count = 0;
    const rows: any[] = [];
    for (const p of products) {
      const spec = specMap.get(`${p.provider}::${p.provider_service_id}`);
      if (!spec) continue;
      const cost = Number(spec.cost_per_1k);
      if (!Number.isFinite(cost)) continue;
      const cfg = pricing.get(String(p.provider)) ?? pricingFromRow(null, fallback);
      const costNgn = costInNgn(cost, cfg);
      const override = p.price_override_per_1k != null ? Number(p.price_override_per_1k) : null;
      const price =
        override != null && Number.isFinite(override) && override >= 0
          ? override
          : sellingPricePer1k(cost, cfg);
      if (!Number.isFinite(price) || price <= 0) continue;
      if (sellsBelowCostAfterFees(price, costNgn)) {
        count += 1;
        if (rows.length < 50) {
          rows.push({
            id: p.id,
            name: p.display_name,
            platform: p.platform,
            price_per_1k: +price.toFixed(4),
            cost_per_1k_ngn: +costNgn.toFixed(4),
            fee: paystackFee(price),
            shortfall: +(costNgn - (price - paystackFee(price))).toFixed(4),
          });
        }
      }
    }
    return { count, rows };
  } catch {
    return { count: 0, rows: [] };
  }
}

// ---------- Financials ----------
export const getFinancials = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { from?: string; to?: string } = {}) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const from = data.from ?? new Date(Date.now() - 30 * 864e5).toISOString();
    const to = data.to ?? new Date().toISOString();
    const spanMs = new Date(to).getTime() - new Date(from).getTime();
    const prevFrom = new Date(new Date(from).getTime() - spanMs).toISOString();

    const [{ data: orders }, { data: funding }, { data: txns }, { data: paystackPayments }] = await Promise.all([
      supabaseAdmin.from("orders").select("id,status,price,provider_cost_ngn,refunded_amount,service_id,created_at,services(platform,name)").gte("created_at", prevFrom).lte("created_at", to),
      supabaseAdmin.from("funding_requests").select("*").gte("created_at", from).lte("created_at", to),
      supabaseAdmin.from("transactions").select("*").gte("created_at", from).lte("created_at", to).order("created_at", { ascending: false }),
      (supabaseAdmin as any)
        .from("paystack_payments")
        .select("id,user_id,customer_email,amount,currency,reference,status,gateway_status,gateway_response,channel,paid_at,credited_at,created_at")
        .order("created_at", { ascending: false })
        .limit(1000),
    ]);

    const inRange = (o: any) => o.created_at >= from && o.created_at <= to;
    const inPrev = (o: any) => o.created_at >= prevFrom && o.created_at < from;
    const cur = (orders ?? []).filter(inRange);
    const prev = (orders ?? []).filter(inPrev);

    // Same rule as the dashboard: exclude cancelled/failed orders and subtract refunds.
    const netRevenue = (o: any) => {
      if (o.status === "cancelled" || o.status === "failed") return 0;
      return Math.max(0, +(Number(o.price || 0) - Number(o.refunded_amount || 0)).toFixed(2));
    };
    const netCost = (o: any) =>
      o.status === "cancelled" || o.status === "failed" ? 0 : Number(o.provider_cost_ngn || 0);
    const revenue = cur.reduce((s, o) => s + netRevenue(o), 0);
    const cost = cur.reduce((s, o) => s + netCost(o), 0);
    const prevRev = prev.reduce((s, o) => s + netRevenue(o), 0);
    const prevCost = prev.reduce((s, o) => s + netCost(o), 0);

    const byMethod = (funding ?? []).reduce<Record<string, number>>((acc, f) => {
      if (f.status === "approved") acc[f.method] = (acc[f.method] || 0) + Number(f.amount);
      return acc;
    }, {});

    const byCategory = cur.reduce<Record<string, { cost: number; revenue: number }>>((acc, o) => {
      const p = (o as any).services?.platform || "Unknown";
      acc[p] ??= { cost: 0, revenue: 0 };
      acc[p].cost += netCost(o);
      acc[p].revenue += netRevenue(o);
      return acc;
    }, {});

    // Webhook events for reconciliation
    const { data: webhookEvents } = await supabaseAdmin.from("webhook_events").select("*").gte("created_at", from).lte("created_at", to).order("created_at", { ascending: false });

    // Paystack payment records and current wallet balances for the admin view.
    const payments = (paystackPayments ?? []) as any[];
    const paymentUserIds = [...new Set(payments.map((p) => p.user_id).filter(Boolean))];
    const { data: paymentWallets } = paymentUserIds.length
      ? await supabaseAdmin.from("wallets").select("user_id,balance").in("user_id", paymentUserIds)
      : { data: [] as any[] };
    const paymentWalletMap = new Map((paymentWallets ?? []).map((w: any) => [w.user_id, Number(w.balance ?? 0)]));
    const money = (rows: any[]) => rows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
    const successful = payments.filter((p) => p.status === "success");
    const pending = payments.filter((p) => p.status === "pending" || p.status === "initialized");
    const failed = payments.filter((p) => p.status === "failed" || p.status === "abandoned");
    const paystack = {
      totalVolume: money(successful),
      successful: { count: successful.length, amount: money(successful) },
      pending: { count: pending.length, amount: money(pending) },
      failed: { count: failed.length, amount: money(failed) },
      payments: payments.map((p) => ({
        ...p,
        amount: Number(p.amount || 0),
        customer_email: p.customer_email || p.user_id,
        wallet_balance: paymentWalletMap.get(p.user_id) ?? 0,
      })),
    };

    // Paystack's 1.5% wallet deposit charge is tracked separately and subtracted
    // once from profit. The ₦5 exchange-rate adjustment is NOT part of this fee.
    const paystackFeeTotal = paystackFeesForPayments(payments, from, to);
    const prevPaystackFee = paystackFeesForPayments(payments, prevFrom, from);
    const profit = +(revenue - cost - paystackFeeTotal).toFixed(2);
    const prevProfit = +(prevRev - prevCost - prevPaystackFee).toFixed(2);

    // Flag orders and services that sell below acquisition cost after the fee.
    const belowCostOrders = cur
      .filter((o: any) => netRevenue(o) > 0)
      .map((o: any) => {
        const rev = netRevenue(o);
        const c = netCost(o);
        const fee = paystackFee(rev);
        return {
          order_id: o.id,
          service: o.services?.name ?? o.service_id,
          platform: o.services?.platform ?? "Unknown",
          revenue: rev,
          cost: c,
          fee,
          net_profit: +(rev - c - fee).toFixed(2),
        };
      })
      .filter((row: any) => row.net_profit < 0);
    const belowCostServices = await findBelowCostServices(supabaseAdmin as any);

    return {
      revenue,
      cost,
      grossProfit: +(revenue - cost).toFixed(2),
      paystackFee: paystackFeeTotal,
      prevPaystackFee,
      profit,
      margin: revenue > 0 ? (profit / revenue) * 100 : 0,
      prevRevenue: prevRev,
      prevProfit,
      belowCostOrders,
      belowCostServices,
      byPaymentMethod: byMethod,
      byCategory,
      transactions: txns ?? [],
      webhookEvents: webhookEvents ?? [],
      paystack,
    };
  });

// ---------- Audit log ----------
export const listAuditLog = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { limit?: number } = {}) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows } = await supabaseAdmin.from("admin_audit_log").select("*").order("created_at", { ascending: false }).limit(data.limit ?? 200);
    return rows ?? [];
  });

// ---------- Alerts ----------
export const getAlerts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: settings }, { data: balance }, { data: failedOrders }, { data: failedWebhooks }, { data: largeOrders }] = await Promise.all([
      supabaseAdmin.from("admin_settings").select("*").eq("id", 1).single(),
      supabaseAdmin.from("provider_balance_cache").select("*").eq("id", 1).single(),
      supabaseAdmin.from("orders").select("id,created_at,error_message,price").not("error_message", "is", null).order("created_at", { ascending: false }).limit(20),
      supabaseAdmin.from("webhook_events").select("*").eq("status", "failed").eq("reconciled", false).order("created_at", { ascending: false }).limit(20),
      supabaseAdmin.from("orders").select("id,price,created_at,user_id").order("price", { ascending: false }).limit(10),
    ]);
    const large = (largeOrders ?? []).filter((o) => Number(o.price) >= Number(settings?.large_order_threshold_ngn ?? 200000));
    const lowBalance = balance && Number(balance.balance_ngn ?? 0) < Number(settings?.low_balance_threshold_ngn ?? 5000);
    return { lowBalance, balance, settings, failedOrders: failedOrders ?? [], failedWebhooks: failedWebhooks ?? [], largeOrders: large };
  });

export const reconcileWebhook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("webhook_events").update({ reconciled: true }).eq("id", data.id);
    await audit(supabaseAdmin, context.userId, "reconcile_webhook", "webhook", data.id, {});
    return { ok: true };
  });

// ---------- Settings ----------
export const updateAdminSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { lowBalance: number; largeOrder: number }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("admin_settings").update({
      low_balance_threshold_ngn: data.lowBalance,
      large_order_threshold_ngn: data.largeOrder,
      updated_at: new Date().toISOString(),
    }).eq("id", 1);
    if (error) throw new Error(error.message);
    await audit(supabaseAdmin, context.userId, "update_settings", "admin_settings", "1", data);
    return { ok: true };
  });
