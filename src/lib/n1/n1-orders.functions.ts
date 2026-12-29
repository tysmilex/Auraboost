import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { orderFinancials, summarizeOrderFinancials } from "@/lib/financials";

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
function orderBucket(status: string | null | undefined): "pending" | "processing" | "completed" | "partial" | "canceled" | "failed" | "refunded" | "other" {
  const f = orderFinancials({ status });
  switch (f.effectiveStatus) {
    case "pending":
      return "pending";
    case "processing":
      return "processing";
    case "completed":
      return "completed";
    case "partial":
      return "partial";
    case "cancelled":
      return "canceled";
    case "failed":
      return "failed";
    case "refunded":
      return "refunded";
    default:
      return "other";
  }
}

/**
 * Admin: what N1 Panel orders have done for the business.
 *
 * Every figure uses the shared order recognition rule:
 * - completed orders count as sales less refunds;
 * - partial orders count the delivered share only;
 * - pending, processing, cancelled, failed and fully refunded orders count ₦0;
 * - supplier cost is matched to the recognised share, so profit is real profit
 *   after supplier cost (before wallet deposit processing fees).
 *
 * Orders placed before the supplier cost snapshot existed have no cost: they
 * are shown with "not recorded" and are excluded from profit until cost is known,
 * rather than being counted as free.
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
        "id, provider_order_id, provider_service_id_snapshot, quantity, remains, price, provider_cost_ngn, refunded_amount, status, provider_status, error_message, created_at, dripfeed, dripfeed_runs, dripfeed_interval, dripfeed_batch_quantity",
      )
      .eq("provider", "n1panel")
      .order("created_at", { ascending: false })
      .limit(5000);
    if (error) throw new Error(error.message);

    const rows = (orders ?? []) as any[];
    const since = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const last30 = rows.filter((row) => new Date(row.created_at).getTime() >= since);
    const allSummary = summarizeOrderFinancials(rows);
    const summary30 = summarizeOrderFinancials(last30);

    const counts = { pending: 0, processing: 0, completed: 0, partial: 0, canceled: 0, failed: 0, refunded: 0, other: 0 };
    for (const row of rows) counts[orderBucket(row.status)] += 1;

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
      salesNgn: allSummary.revenue,
      costNgn: allSummary.supplierCost,
      profitNgn: allSummary.profit,
      costUsd: fx > 0 ? Math.round((allSummary.supplierCost / fx) * 100) / 100 : null,
      refundedNgn: allSummary.refundedAmount,
      excludedNgn: allSummary.excludedValue,
      recognisedOrders: allSummary.recognisedCount,
      unknownCostOrders: allSummary.unknownCostOrders,
      sales30Ngn: summary30.revenue,
      cost30Ngn: summary30.supplierCost,
      profit30Ngn: summary30.profit,
      refunded30Ngn: summary30.refundedAmount,
      recent: recent.map((row) => {
        const f = orderFinancials(row);
        return {
          id: row.id,
          providerOrderId: row.provider_order_id ?? null,
          serviceName:
            nameByService.get(String(row.provider_service_id_snapshot ?? "")) ?? `Service ${row.provider_service_id_snapshot ?? "?"}`,
          quantity: Number(row.quantity ?? 0),
          remains: row.remains != null ? Number(row.remains) : null,
          dripfeed: Boolean(row.dripfeed),
          dripfeedRuns: row.dripfeed_runs ?? null,
          dripfeedInterval: row.dripfeed_interval ?? null,
          dripfeedBatchQuantity: row.dripfeed_batch_quantity ?? null,
          priceNgn: f.grossAmount,
          refundedNgn: f.refundedAmount,
          recognisedRevenueNgn: f.recognisedRevenue,
          costNgn: f.fullSupplierCost,
          recognisedCostNgn: f.supplierCost,
          profitNgn: f.recognised ? f.profit : 0,
          costKnown: f.costKnown,
          recognised: f.recognised,
          effectiveStatus: f.effectiveStatus,
          status: row.status ?? "pending",
          providerStatus: row.provider_status ?? null,
          error: row.error_message ?? null,
          createdAt: row.created_at,
        };
      }),
    };
  });
