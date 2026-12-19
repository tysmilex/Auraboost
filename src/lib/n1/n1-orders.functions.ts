import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { n1PriceView } from "./n1.functions";

type Ctx = { supabase: any; userId: string };

async function assertAdmin(ctx: Ctx) {
  const { data } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (!data) throw new Error("Admin only");
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

/** Which headline figure an order status belongs to. */
function orderBucket(status: string | null | undefined): "pending" | "processing" | "completed" | "partial" | "canceled" | "failed" | "other" {
  switch (String(status ?? "").toLowerCase()) {
    case "pending":
      return "pending";
    case "processing":
    case "in progress":
    case "inprogress":
      return "processing";
    case "completed":
      return "completed";
    case "partial":
      return "partial";
    case "canceled":
    case "cancelled":
      return "canceled";
    case "failed":
      return "failed";
    default:
      return "other";
  }
}

/**
 * Admin: what N1 Panel orders have done for the business.
 *
 * Sales and supplier cost come from the order rows themselves, so a later
 * provider price change never rewrites the history of an order. Orders placed
 * before the cost snapshot existed show no supplier cost; they are left out of
 * profit rather than counted as free.
 */
export const adminN1Orders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { loadN1Provider, n1FxRate } = await import("./n1-sync.server");
    const provider = await loadN1Provider();
    const fx = n1FxRate(provider);
    const db = await admin();

    const { data: orders, error } = await db
      .from("orders")
      .select(
        "id, provider_order_id, provider_service_id_snapshot, quantity, price, provider_cost_ngn, status, provider_status, error_message, created_at, dripfeed, dripfeed_runs, dripfeed_interval, dripfeed_batch_quantity",
      )
      .eq("provider", "n1panel")
      .order("created_at", { ascending: false })
      .limit(5000);
    if (error) throw new Error(error.message);

    const rows = (orders ?? []) as any[];
    const since = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const counts = { pending: 0, processing: 0, completed: 0, partial: 0, canceled: 0, failed: 0, other: 0 };
    let salesNgn = 0;
    let costNgn = 0;
    let sales30Ngn = 0;
    let cost30Ngn = 0;
    for (const row of rows) {
      counts[orderBucket(row.status)] += 1;
      const price = Number(row.price ?? 0) || 0;
      const cost = Number(row.provider_cost_ngn ?? 0) || 0;
      salesNgn += price;
      costNgn += cost;
      if (new Date(row.created_at).getTime() >= since) {
        sales30Ngn += price;
        cost30Ngn += cost;
      }
    }

    const recent = rows.slice(0, 25);
    const serviceIds = Array.from(new Set(recent.map((r) => String(r.provider_service_id_snapshot ?? "")))).filter(Boolean);
    const nameByService = new Map<string, string>();
    if (serviceIds.length) {
      const { data: services } = await db
        .from("provider_services")
        .select("service_id, name, customer_name")
        .eq("provider", "n1panel")
        .in("service_id", serviceIds);
      for (const s of services ?? []) nameByService.set(String(s.service_id), s.customer_name || s.name);
    }

    return {
      total: rows.length,
      counts,
      salesNgn: Math.round(salesNgn * 100) / 100,
      costNgn: Math.round(costNgn * 100) / 100,
      profitNgn: Math.round((salesNgn - costNgn) * 100) / 100,
      costUsd: fx > 0 ? Math.round((costNgn / fx) * 100) / 100 : null,
      sales30Ngn: Math.round(sales30Ngn * 100) / 100,
      profit30Ngn: Math.round((sales30Ngn - cost30Ngn) * 100) / 100,
      recent: recent.map((row) => ({
        id: row.id,
        providerOrderId: row.provider_order_id ?? null,
        serviceName:
          nameByService.get(String(row.provider_service_id_snapshot ?? "")) ?? `Service ${row.provider_service_id_snapshot ?? "?"}`,
        quantity: Number(row.quantity ?? 0),
        dripfeed: Boolean(row.dripfeed),
        dripfeedRuns: row.dripfeed_runs ?? null,
        dripfeedInterval: row.dripfeed_interval ?? null,
        dripfeedBatchQuantity: row.dripfeed_batch_quantity ?? null,
        priceNgn: Number(row.price ?? 0),
        costNgn: row.provider_cost_ngn != null ? Number(row.provider_cost_ngn) : null,
        status: row.status ?? "pending",
        providerStatus: row.provider_status ?? null,
        error: row.error_message ?? null,
        createdAt: row.created_at,
      })),
    };
  });
