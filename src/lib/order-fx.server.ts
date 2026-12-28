/**
 * Save the exchange-rate snapshot for a placed order.
 *
 * The order row already locks the naira price (orders.price) and the supplier
 * cost at that moment (orders.provider_cost_ngn). This adds the rate used, the
 * USD price, the converted NGN price, the supplier cost and the calculated
 * profit (after the allocated 1.5% Paystack fee) as one durable ledger row in
 * webhook_events. Later rate changes never touch it.
 */

import { FX_ADDITION_NGN, round2, round4 } from "@/lib/aboki-fx";
import { netProfitAfterFees, paystackFee } from "@/lib/paystack-fees";

export type OrderFxSnapshot = {
  order_id: string;
  order_created_at: string | null;
  provider: string | null;
  rate_used: number | null;
  sell_rate: number | null;
  additional_ngn: number;
  usd_price: number | null;
  usd_price_per_1k: number | null;
  supplier_cost_usd: number | null;
  supplier_cost_ngn: number;
  ngn_price: number;
  paystack_fee_allocated: number;
  gross_profit_ngn: number;
  net_profit_ngn: number;
  currency: "USD/NGN";
  created_at: string;
};

export async function recordOrderFxSnapshot(
  db: any,
  order: any,
  providerCode: string,
  rateUsedOverride?: number | null,
): Promise<OrderFxSnapshot | null> {
  try {
    const orderId = String(order?.id ?? "");
    if (!orderId) return null;
    const price = Number(order?.price ?? 0);
    const costNgn = Number(order?.provider_cost_ngn ?? 0);
    const quantity = Number(order?.quantity ?? 0);
    const provider = providerCode || String(order?.provider ?? "n1panel");

    let costUsdPer1k = Number.NaN;
    try {
      const { data: ps } = await db
        .from("provider_services")
        .select("cost_per_1k")
        .eq("provider", provider)
        .eq("service_id", String(order?.provider_service_id_snapshot ?? ""))
        .maybeSingle();
      if (ps?.cost_per_1k != null) costUsdPer1k = Number(ps.cost_per_1k);
    } catch {
      /* snapshot still records the naira values below */
    }

    const supplierCostUsd =
      Number.isFinite(costUsdPer1k) && quantity > 0 ? (costUsdPer1k * quantity) / 1000 : null;
    // Prefer the supplier's dollar rate read just before the order was charged.
    // Fall back to supplier cost NGN / supplier cost USD when it is not supplied.
    // (provider_cost_ngn is stored to 2 decimals, so dividing by cost alone can be
    // off by a few kobo.)
    const override = Number(rateUsedOverride);
    const rateUsed =
      Number.isFinite(override) && override > 0
        ? override
        : supplierCostUsd != null && supplierCostUsd > 0 && costNgn > 0
          ? costNgn / supplierCostUsd
          : null;
    const usdPrice = rateUsed != null && rateUsed > 0 ? price / rateUsed : null;
    const fee = paystackFee(price);
    const { netProfit } = netProfitAfterFees({ revenueNgn: price, supplierCostNgn: costNgn, feeNgn: fee });

    const snapshot: OrderFxSnapshot = {
      order_id: orderId,
      order_created_at: order?.created_at ?? null,
      provider,
      rate_used: rateUsed != null ? round2(rateUsed) : null,
      sell_rate: rateUsed != null ? round2(rateUsed - FX_ADDITION_NGN) : null,
      additional_ngn: FX_ADDITION_NGN,
      usd_price: usdPrice != null ? round4(usdPrice) : null,
      usd_price_per_1k: usdPrice != null && quantity > 0 ? round4((usdPrice * 1000) / quantity) : null,
      supplier_cost_usd: supplierCostUsd != null ? round4(supplierCostUsd) : null,
      supplier_cost_ngn: round2(costNgn),
      ngn_price: round2(price),
      paystack_fee_allocated: fee,
      gross_profit_ngn: round2(price - costNgn),
      net_profit_ngn: netProfit,
      currency: "USD/NGN",
      created_at: new Date().toISOString(),
    };

    await db.from("webhook_events").insert({
      provider: "order-fx",
      reference: orderId,
      event_type: "order_fx_snapshot",
      payload: snapshot,
      status: "ok",
      error: null,
    });
    return snapshot;
  } catch (e: any) {
    console.error("[order-fx] snapshot failed", e?.message ?? e);
    return null;
  }
}
