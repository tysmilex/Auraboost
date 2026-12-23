import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { N1_DEFAULT_MARKUP, markupAmountUsd, sellingPriceUsd } from "@/lib/n1pricing";

type Ctx = { supabase: any; userId: string };

async function assertAdmin(ctx: Ctx) {
  const { data } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (!data) throw new Error("Admin only");
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // These tables are new, so the generated types do not know them yet.
  return supabaseAdmin as any;
}

async function audit(ctx: Ctx, action: string, entityId: string | null, details: Record<string, any> = {}) {
  await (await admin()).from("admin_audit_log").insert({
    admin_id: ctx.userId,
    action,
    entity_type: "n1panel",
    entity_id: entityId,
    details,
  });
}

export type N1State = "new" | "approved" | "ready" | "live" | "unavailable";

export function n1State(row: {
  approved?: boolean | null;
  enabled?: boolean | null;
  is_published?: boolean | null;
  availability?: string | null;
}): N1State {
  if (row.availability === "unavailable") return "unavailable";
  if (row.is_published) return "live";
  if (row.approved && row.enabled) return "ready";
  if (row.approved) return "approved";
  return "new";
}

export type N1PriceView = {
  costUsd: number;
  markupPercent: number;
  markupUsd: number;
  auraUsd: number;
  auraNgn: number;
};

/** Provider price -> 15% markup -> AuraBoost price, in dollars and in naira. */
export function n1PriceView(costUsd: number, markup = N1_DEFAULT_MARKUP, fxRateToNgn = 0): N1PriceView {
  const cost = Number.isFinite(Number(costUsd)) ? Number(costUsd) : 0;
  const rate = Number.isFinite(markup) && markup >= 0 ? markup : N1_DEFAULT_MARKUP;
  const auraUsd = sellingPriceUsd(cost, rate);
  return {
    costUsd: cost,
    markupPercent: rate,
    markupUsd: markupAmountUsd(cost, rate),
    auraUsd,
    auraNgn: fxRateToNgn > 0 ? Math.round(auraUsd * fxRateToNgn * 100) / 100 : 0,
  };
}

/** Admin: connection state, counts per review state, and the latest alerts. */
export const adminN1Overview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { loadN1Provider, n1Markup, n1FxRate, n1KeySource } = await import("./n1-sync.server");
    const { classifyN1Status, describeN1Status } = await import("./n1-monitor");
    const provider = await loadN1Provider();
    const keySource = await n1KeySource(provider);
    const db = await admin();

    const countOf = async (extra: (q: any) => any) => {
      let q = db.from("provider_services").select("id", { count: "exact", head: true }).eq("provider", "n1panel");
      q = extra(q) ?? q;
      const { count, error } = await q;
      if (error) throw new Error(error.message);
      return count ?? 0;
    };

    const [total, newCount, approvedCount, readyCount, liveCount, unavailableCount, dripfeedCount] = await Promise.all([
      countOf((q) => q),
      countOf((q) => q.eq("approved", false).neq("availability", "unavailable")),
      countOf((q) => q.eq("approved", true).eq("enabled", false)),
      countOf((q) => q.eq("approved", true).eq("enabled", true).eq("is_published", false)),
      countOf((q) => q.eq("is_published", true)),
      countOf((q) => q.eq("availability", "unavailable")),
      countOf((q) => q.eq("dripfeed", true)),
    ]);

    const { data: activeProducts } = await db
      .from("products")
      .select("provider_service_id")
      .eq("provider", "n1panel")
      .eq("is_active", true);
    const { data: publishedSources } = await db
      .from("provider_services")
      .select("service_id, availability, is_published, enabled")
      .eq("provider", "n1panel");
    const publishedById = new Map<string, any>();
    for (const row of publishedSources ?? []) publishedById.set(String(row.service_id), row);
    let sellableLive = 0;
    for (const row of activeProducts ?? []) {
      const source = publishedById.get(String(row.provider_service_id));
      if (source && source.availability === "available" && source.is_published) sellableLive += 1;
    }
    const catalogueMismatch = (activeProducts ?? []).length - sellableLive;

    const { data: platforms } = await db
      .from("provider_services")
      .select("platform")
      .eq("provider", "n1panel")
      .limit(20000);
    const platformCounts: Record<string, number> = {};
    for (const row of platforms ?? []) {
      const key = String(row.platform ?? "Other");
      platformCounts[key] = (platformCounts[key] ?? 0) + 1;
    }

    const { data: alerts } = await db
      .from("catalogue_alerts")
      .select("id, kind, service_id, service_name, details, seen, created_at")
      .eq("provider", "n1panel")
      .order("created_at", { ascending: false })
      .limit(8);

    const { count: unseenAlerts } = await db
      .from("catalogue_alerts")
      .select("id", { count: "exact", head: true })
      .eq("provider", "n1panel")
      .eq("seen", false);

    const monitorStatus = classifyN1Status({
      isActive: provider.is_active,
      keySource,
      lastTestOk: provider.last_test_ok,
      lastTestMessage: provider.last_test_message,
      lastError: provider.last_error,
      lastErrorAt: provider.last_error_at,
      lastSuccessAt: provider.last_success_at,
      servicesSyncedAt: provider.services_synced_at,
      lastSyncStatus: provider.last_sync_status,
    });

    return {
      provider: {
        name: provider.name,
        apiUrl: provider.api_url,
        isActive: provider.is_active,
        currency: String(provider.currency ?? "USD").toUpperCase(),
        balance: provider.balance != null ? Number(provider.balance) : null,
        balanceCurrency: provider.balance_currency,
        balanceUpdatedAt: provider.balance_updated_at,
        lastSuccessAt: provider.last_success_at,
        lastError: provider.last_error,
        lastErrorAt: provider.last_error_at,
        lastTestedAt: provider.last_tested_at,
        lastTestOk: provider.last_test_ok,
        lastTestMessage: provider.last_test_message,
        lastSyncStatus: provider.last_sync_status,
        lastSyncMessage: provider.last_sync_message,
      },
      monitor: describeN1Status(monitorStatus),
      catalogue: {
        activeProducts: (activeProducts ?? []).length,
        sellableLive,
        mismatch: catalogueMismatch,
      },
      keySource,
      markup: n1Markup(provider),
      fxRateToNgn: n1FxRate(provider),
      lastSync: provider.services_synced_at,
      lastError: provider.last_error,
      counts: {
        total,
        new: newCount,
        approved: approvedCount,
        ready: readyCount,
        live: liveCount,
        unavailable: unavailableCount,
        dripfeed: dripfeedCount,
      },
      platforms: Object.entries(platformCounts)
        .map(([platform, count]) => ({ platform, count }))
        .sort((a, b) => b.count - a.count),
      alerts: alerts ?? [],
      unseenAlerts: unseenAlerts ?? 0,
    };
  });

/** Admin: import the catalogue. Nothing becomes visible to customers. */
export const adminN1Sync = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { syncN1Catalogue } = await import("./n1-sync.server");
    const result = await syncN1Catalogue();
    await audit(context, "n1panel_sync", null, result as any);
    return result;
  });

/** Admin: check the connection without importing anything. */
export const adminN1TestConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { loadN1Provider, n1KeySource } = await import("./n1-sync.server");
    const { probeProvider, recordProbe, getProviderApiKey } = await import("@/lib/providers/provider.server");
    const provider = await loadN1Provider();
    const source = await n1KeySource(provider);

    if (source === "none") {
      return {
        ok: false,
        message:
          "No N1 Panel API key is saved. Paste it below to check and store it on the server, then try again.",
        keySource: source,
      };
    }
    try {
      const key = await getProviderApiKey(provider);
      const probe = await probeProvider({ name: provider.name, apiUrl: provider.api_url, apiKey: key });
      await recordProbe(provider.id, probe);
      await audit(context, "n1panel_connection_test", provider.id, { ok: probe.ok, message: probe.message.slice(0, 200) });
      return { ...probe, keySource: source };
    } catch (e: any) {
      const probe = { ok: false, status: "failed" as const, message: String(e?.message ?? e) };
      await recordProbe(provider.id, probe);
      return { ...probe, keySource: source };
    }
  });

/** Admin: save an API key after checking it works. The key is never returned. */
export const adminN1SaveKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { apiKey: string }) => {
    const apiKey = String(input?.apiKey ?? "").trim();
    if (apiKey.length < 6) throw new Error("Paste the full N1 Panel API key.");
    return { apiKey };
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { loadN1Provider } = await import("./n1-sync.server");
    const { probeProvider, recordProbe } = await import("@/lib/providers/provider.server");
    const provider = await loadN1Provider();
    const probe = await probeProvider({ name: provider.name, apiUrl: provider.api_url, apiKey: data.apiKey });
    if (!probe.ok) throw new Error(`The key did not work, so it was not saved. ${probe.message}`);
    const db = await admin();
    const { error } = await db
      .from("provider_credentials")
      .upsert({ provider_id: provider.id, api_key: data.apiKey, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    await recordProbe(provider.id, probe);
    await audit(context, "n1panel_key_saved", provider.id, { ok: probe.ok });
    return { ok: true, message: probe.message };
  });

/** Admin: one page of imported services with the full price breakdown. */
export const adminN1List = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      search?: string;
      platform?: string;
      state?: string;
      sort?: string;
      limit?: number;
      offset?: number;
    }) => input ?? {},
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { loadN1Provider, n1Markup, n1FxRate } = await import("./n1-sync.server");
    const provider = await loadN1Provider();
    const markup = n1Markup(provider);
    const fx = n1FxRate(provider);
    const db = await admin();

    const limit = Math.min(Math.max(Number(data.limit ?? 50), 1), 200);
    const offset = Math.max(Number(data.offset ?? 0), 0);

    let q = db
      .from("provider_services")
      .select("*", { count: "exact" })
      .eq("provider", "n1panel");

    const state = String(data.state ?? "all");
    if (state === "new") q = q.eq("approved", false);
    else if (state === "approved") q = q.eq("approved", true).eq("enabled", false);
    else if (state === "ready") q = q.eq("approved", true).eq("enabled", true).eq("is_published", false);
    else if (state === "live") q = q.eq("is_published", true);
    else if (state === "unavailable") q = q.eq("availability", "unavailable");
    if (state !== "unavailable" && state !== "all") q = q.neq("availability", "unavailable");

    if (data.platform && data.platform !== "all") q = q.eq("platform", data.platform);

    const search = String(data.search ?? "").trim();
    if (search) {
      const safe = search.replace(/[%,()]/g, " ").trim();
      if (safe) q = q.or(`name.ilike.%${safe}%,category.ilike.%${safe}%,service_id.ilike.%${safe}%`);
    }

    const sort = String(data.sort ?? "platform");
    if (sort === "price_asc") q = q.order("cost_per_1k", { ascending: true });
    else if (sort === "price_desc") q = q.order("cost_per_1k", { ascending: false });
    else if (sort === "name") q = q.order("name", { ascending: true });
    else if (sort === "changed") q = q.order("price_changed_at", { ascending: false, nullsFirst: false });
    else if (sort === "newest") q = q.order("last_seen_at", { ascending: false });
    else q = q.order("platform", { ascending: true }).order("cost_per_1k", { ascending: true });

    q = q.range(offset, offset + limit - 1);
    const { data: rows, count, error } = await q;
    if (error) throw new Error(error.message);

    return {
      markup,
      fxRateToNgn: fx,
      count: count ?? 0,
      limit,
      offset,
      rows: (rows ?? []).map((row: any) => {
        const price = n1PriceView(Number(row.cost_per_1k ?? 0), markup, fx);
        return {
          id: row.id,
          serviceId: String(row.service_id),
          name: row.name,
          customerName: row.customer_name ?? null,
          category: row.category ?? null,
          platform: row.platform ?? "Other",
          serviceType: row.service_type ?? null,
          availability: row.availability ?? "available",
          approved: Boolean(row.approved),
          enabled: Boolean(row.enabled),
          isPublished: Boolean(row.is_published),
          state: n1State(row),
          minOrder: row.min_order,
          maxOrder: row.max_order,
          refill: Boolean(row.refill),
          refillDays: row.refill_days ?? null,
          cancellable: Boolean(row.cancellable),
          dripfeed: Boolean(row.dripfeed),
          startTime: row.start_time ?? null,
          deliveryTime: row.delivery_time ?? null,
          deliverySpeed: row.delivery_speed ?? null,
          retention: row.retention ?? null,
          dropInfo: row.drop_info ?? null,
          previousCostUsd: row.previous_cost_per_1k != null ? Number(row.previous_cost_per_1k) : null,
          priceChangedAt: row.price_changed_at ?? null,
          price,
        };
      }),
    };
  });

/** Admin: everything known about one imported service, plus its price history. */
export const adminN1Detail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => {
    if (!input?.id) throw new Error("Missing service id");
    return input;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { loadN1Provider, n1Markup, n1FxRate, n1ProductFor } = await import("./n1-sync.server");
    const provider = await loadN1Provider();
    const markup = n1Markup(provider);
    const fx = n1FxRate(provider);
    const db = await admin();
    const { data: row, error } = await db.from("provider_services").select("*").eq("id", data.id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) throw new Error("Service not found");

    const { data: history } = await db
      .from("provider_service_price_history")
      .select("old_cost, new_cost, change_percent, detected_at")
      .eq("provider", "n1panel")
      .eq("service_id", String(row.service_id))
      .order("detected_at", { ascending: false })
      .limit(20);

    return {
      row,
      product: await n1ProductFor(String(row.service_id)),
      price: n1PriceView(Number(row.cost_per_1k ?? 0), markup, fx),
      markup,
      fxRateToNgn: fx,
      history: (history ?? []).map((h: any) => ({
        oldCost: h.old_cost != null ? Number(h.old_cost) : null,
        newCost: Number(h.new_cost),
        changePercent: h.change_percent != null ? Number(h.change_percent) : null,
        detectedAt: h.detected_at,
      })),
    };
  });

/** Admin: change the customer-facing wording. Provider data is untouched. */
export const adminN1UpdateService = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      id: string;
      customerName?: string | null;
      customerDescription?: string | null;
      category?: string | null;
      reviewNote?: string | null;
    }) => {
      if (!input?.id) throw new Error("Missing service id");
      const clean = (v: unknown, max: number, label: string) => {
        if (v == null) return null;
        const text = String(v).trim();
        if (text.length > max) throw new Error(`${label} is too long (maximum ${max} characters).`);
        return text || null;
      };
      return {
        id: input.id,
        customerName: clean(input.customerName, 160, "The customer name"),
        customerDescription: clean(input.customerDescription, 1200, "The customer description"),
        category: clean(input.category, 80, "The category"),
        reviewNote: clean(input.reviewNote, 1000, "The review note"),
      };
    },
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const patch: Record<string, any> = {
      customer_name: data.customerName,
      customer_description: data.customerDescription,
      category: data.category,
      review_note: data.reviewNote,
    };
    const { error } = await db.from("provider_services").update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);

    // Keep a live product in step with the wording, so customers see the same text.
    const { data: row } = await db
      .from("provider_services")
      .select("service_id, is_published")
      .eq("id", data.id)
      .maybeSingle();
    if (row?.is_published) {
      await db
        .from("products")
        .update({
          display_name: data.customerName ?? undefined,
          description: data.customerDescription ?? undefined,
          category: data.category ?? undefined,
        })
        .eq("provider", "n1panel")
        .eq("provider_service_id", String(row.service_id));
    }

    await audit(context, "n1panel_service_updated", data.id, {
      customer_name: data.customerName,
      category: data.category,
    });
    return { ok: true };
  });

/**
 * Admin: review actions.
 *  approve   -> marked as reviewed (still hidden)
 *  unapprove -> back to review, removed from customers at once
 *  enable / disable -> sellable switch (needs approval)
 *  publish / unpublish -> create or switch off the customer product
 */
export const adminN1Bulk = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { ids: string[]; action: string }) => {
    const ids = Array.isArray(input?.ids) ? input.ids.filter(Boolean) : [];
    if (ids.length === 0) throw new Error("Select at least one service.");
    if (ids.length > 500) throw new Error("Select 500 services or fewer at a time.");
    const allowed = ["approve", "unapprove", "enable", "disable", "publish", "unpublish"];
    if (!allowed.includes(input.action)) throw new Error("Unknown action.");
    return { ids, action: input.action };
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const now = new Date().toISOString();

    const { data: rows, error } = await db.from("provider_services").select("*").in("id", data.ids);
    if (error) throw new Error(error.message);
    if (!rows?.length) throw new Error("Services not found");

    const publishTargets = rows.filter((row: any) => {
      if (row.availability === "unavailable") return false;
      if (row.approved && row.enabled) return true;
      return false;
    });

    switch (data.action) {
      case "approve": {
        const { error: e } = await db
          .from("provider_services")
          .update({ approved: true, approved_at: now, approved_by: context.userId })
          .in("id", data.ids);
        if (e) throw new Error(e.message);
        break;
      }
      case "unapprove": {
        const ids = rows.map((r: any) => r.id);
        const { error: e } = await db
          .from("provider_services")
          .update({ approved: false, enabled: false, is_published: false })
          .in("id", ids);
        if (e) throw new Error(e.message);
        await db
          .from("products")
          .update({ is_active: false, disabled_reason: "Taken back for review" })
          .eq("provider", "n1panel")
          .in("provider_service_id", rows.map((r: any) => String(r.service_id)));
        break;
      }
      case "enable": {
        const notApproved = rows.filter((r: any) => !r.approved);
        if (notApproved.length) {
          throw new Error(`Approve ${notApproved.length} service(s) first. A service must be reviewed before it can be sold.`);
        }
        const { error: e } = await db.from("provider_services").update({ enabled: true }).in("id", data.ids);
        if (e) throw new Error(e.message);
        break;
      }
      case "disable": {
        const { error: e } = await db
          .from("provider_services")
          .update({ enabled: false, is_published: false })
          .in("id", data.ids);
        if (e) throw new Error(e.message);
        await db
          .from("products")
          .update({ is_active: false, disabled_reason: "Switched off in the N1 review" })
          .eq("provider", "n1panel")
          .in("provider_service_id", rows.map((r: any) => String(r.service_id)));
        break;
      }
      case "publish": {
        if (publishTargets.length === 0) {
          throw new Error("No service in this selection is ready. Approve it and enable it first.");
        }
        const { data: existingProducts } = await db
          .from("products")
          .select("id, provider_service_id")
          .eq("provider", "n1panel")
          .in("provider_service_id", publishTargets.map((r: any) => String(r.service_id)));
        const productByService = new Map<string, string>(
          (existingProducts ?? []).map((p: any) => [String(p.provider_service_id), p.id]),
        );

        for (const row of publishTargets) {
          const serviceId = String(row.service_id);
          const name = row.customer_name || row.name;
          const description = row.customer_description || row.description || null;
          const existingId = productByService.get(serviceId);
          if (existingId) {
            const { error: e } = await db
              .from("products")
              .update({
                display_name: name,
                description,
                category: row.category,
                platform: row.platform ?? "Other",
                is_active: true,
                disabled_reason: null,
              })
              .eq("id", existingId);
            if (e) throw new Error(e.message);
          } else {
            const { error: e } = await db.from("products").insert({
              provider: "n1panel",
              provider_service_id: serviceId,
              platform: row.platform ?? "Other",
              category: row.category,
              display_name: name,
              description,
              is_active: true,
              sort_order: 0,
            });
            if (e) throw new Error(e.message);
          }
          await db.from("provider_services").update({ is_published: true }).eq("id", row.id);
        }
        break;
      }
      case "unpublish": {
        const { error: e } = await db.from("provider_services").update({ is_published: false }).in("id", data.ids);
        if (e) throw new Error(e.message);
        await db
          .from("products")
          .update({ is_active: false, disabled_reason: "Unpublished in the N1 review" })
          .eq("provider", "n1panel")
          .in("provider_service_id", rows.map((r: any) => String(r.service_id)));
        break;
      }
    }

    await audit(context, `n1panel_${data.action}`, null, {
      count: data.action === "publish" ? publishTargets.length : data.ids.length,
      skipped: data.action === "publish" ? rows.length - publishTargets.length : 0,
    });
    return {
      changed: data.action === "publish" ? publishTargets.length : data.ids.length,
      skipped: data.action === "publish" ? rows.length - publishTargets.length : 0,
    };
  });

/** Admin: mark the N1 change alerts as read. */
export const adminN1MarkAlertsSeen = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { error } = await db
      .from("catalogue_alerts")
      .update({ seen: true })
      .eq("provider", "n1panel")
      .eq("seen", false);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
