/**
 * Paystack wallet deposit fee rules, kept separate from the Aura Boost
 * exchange-rate adjustment (which is exactly ₦5 per dollar).
 *
 * Paystack's wallet deposit processing charge is 1.5% of the amount
 * deposited. The fee is an operating cost: it lowers profit once, and is
 * never mixed into the customer price or the exchange rate.
 */
export const PAYSTACK_FEE_RATE = 0.015;

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Paystack fee on a naira deposit or on allocated order revenue. */
export function paystackFee(amountNgn: number): number {
  const amount = Number(amountNgn);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return round2(amount * PAYSTACK_FEE_RATE);
}

/** Total fee for successful Paystack deposits. Failed deposits cost nothing. */
export function paystackFeesForPayments(
  payments: Array<{ status?: string | null; amount?: number | string | null; paid_at?: string | null; created_at?: string | null }>,
  fromIso: string | null,
  toIso: string | null,
): number {
  const from = fromIso ? Date.parse(fromIso) : null;
  const to = toIso ? Date.parse(toIso) : null;
  let total = 0;
  for (const p of payments ?? []) {
    if (String(p.status ?? "").toLowerCase() !== "success") continue;
    const stamp = p.paid_at ?? p.created_at ?? null;
    const ms = stamp ? Date.parse(stamp) : NaN;
    if (from != null && Number.isFinite(ms) && ms < from) continue;
    if (to != null && Number.isFinite(ms) && ms > to) continue;
    const amount = Number(p.amount ?? 0);
    if (Number.isFinite(amount) && amount > 0) total += amount;
  }
  return paystackFee(total);
}

/**
 * Actual profit for an order: customer revenue - supplier cost - allocated
 * Paystack fee. The fee is subtracted exactly once.
 */
export function netProfitAfterFees(args: {
  revenueNgn: number;
  supplierCostNgn: number;
  feeNgn?: number;
}): { fee: number; netProfit: number } {
  const revenue = Number(args.revenueNgn) || 0;
  const cost = Number(args.supplierCostNgn) || 0;
  const fee = args.feeNgn != null ? round2(Number(args.feeNgn) || 0) : paystackFee(revenue);
  return { fee, netProfit: round2(revenue - cost - fee) };
}

/** True when a service would sell below its acquisition cost after the 1.5% fee. */
export function sellsBelowCostAfterFees(priceNgn: number, costNgn: number): boolean {
  const price = Number(priceNgn);
  const cost = Number(costNgn);
  if (!Number.isFinite(price) || !Number.isFinite(cost) || cost <= 0) return false;
  if (price <= 0) return true;
  return price - paystackFee(price) < cost;
}
