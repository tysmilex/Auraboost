/**
 * Customer price rules (for DISPLAY). The database function public.customer_price_per_1k()
 * is the one that decides what a customer is actually CHARGED. Keep the two identical.
 *
 *  1. Convert the supplier's price per 1,000 into Naira (USD suppliers: price x dollar rate).
 *  2. If the supplier has a tier and the Naira price is AT OR ABOVE the threshold, use the "high" markup.
 *     Otherwise use the normal markup.
 *  3. Customer price per 1,000 = Naira price x (1 + markup).
 *
 * Active supplier:
 *   N1 Panel (US dollars): +15% on everything, using the daily dollar rate.
 * The tier fields remain generic so another supplier can use a high-price tier
 * without code changes.
 */
export const DEFAULT_MARKUP = 0.15;

export type ProviderPricing = {
  currency: string; // "NGN", "USD", ...
  fxToNgn: number; // Naira for 1 unit of the supplier's currency (1 for NGN)
  markup: number; // normal markup, e.g. 0.15 = 15%
  markupHigh: number | null; // markup for prices at/above the threshold, e.g. 0.13
  thresholdNgn: number | null; // threshold in Naira per 1,000, e.g. 5000
};

/** Round to 4 decimals, halves away from zero (same as Postgres ROUND). */
function round4(x: number): number {
  const s = Math.sign(x) || 1;
  return (s * Math.round(Math.abs(x) * 1e4 + 1e-9)) / 1e4;
}

export function costInNgn(costPer1k: number, p: ProviderPricing): number {
  return String(p.currency).toUpperCase() === "NGN" ? costPer1k : costPer1k * p.fxToNgn;
}

export function markupFor(costNgnPer1k: number, p: ProviderPricing): number {
  if (p.thresholdNgn != null && p.markupHigh != null && costNgnPer1k >= p.thresholdNgn)
    return p.markupHigh;
  return p.markup;
}

/** Customer price per 1,000 in Naira, before any per-product override. */
export function sellingPricePer1k(costPer1k: number, p: ProviderPricing): number {
  const ngn = costInNgn(costPer1k, p);
  return round4(ngn * (1 + markupFor(ngn, p)));
}

/** Build the pricing settings from a `providers` table row (or null for an unknown provider). */
export function pricingFromRow(
  row: any | null,
  fallbackMarkup: number = DEFAULT_MARKUP,
): ProviderPricing {
  const num = (v: unknown): number | null =>
    v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v);
  return {
    currency: String(row?.currency ?? "NGN").toUpperCase(),
    fxToNgn: num(row?.fx_rate_to_ngn) ?? 1,
    markup: num(row?.markup_percent) ?? fallbackMarkup,
    markupHigh: num(row?.markup_percent_high),
    thresholdNgn: num(row?.markup_threshold_ngn),
  };
}
