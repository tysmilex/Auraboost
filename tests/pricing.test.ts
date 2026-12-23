import { test } from "node:test";
import assert from "node:assert/strict";
import { sellingPricePer1k, costInNgn, pricingFromRow, markupFor } from "../src/lib/pricing.ts";

// Same settings the live database uses for the only active supplier: N1 Panel.
const N1PANEL = (fx: number) =>
  pricingFromRow({
    currency: "USD",
    fx_rate_to_ngn: fx,
    markup_percent: 0.15,
    markup_percent_high: null,
    markup_threshold_ngn: null,
  });

test("N1Panel: dollars x today's rate x 1.15", () => {
  assert.equal(sellingPricePer1k(2.0, N1PANEL(1344.4702)), 3092.2815);
  assert.equal(sellingPricePer1k(0.5, N1PANEL(1344.4702)), 773.0704);
});
test("N1Panel: when the dollar rate changes, the price follows", () => {
  assert.equal(sellingPricePer1k(2.0, N1PANEL(1400)), 3220);
  assert.equal(costInNgn(2.0, N1PANEL(1400)), 2800);
});
test("N1Panel has no tier: a big dollar price still gets +15%", () => {
  assert.equal(sellingPricePer1k(10, N1PANEL(1400)), 16100); // N14,000 cost, still 15%
});
test("generic tier: supplier price below the threshold uses the normal markup", () => {
  const p = pricingFromRow({
    currency: "NGN",
    fx_rate_to_ngn: 1,
    markup_percent: 0.2,
    markup_percent_high: 0.13,
    markup_threshold_ngn: 5000,
  });
  assert.equal(sellingPricePer1k(1000, p), 1200);
  assert.equal(sellingPricePer1k(4999, p), 5998.8);
  assert.equal(markupFor(4999.99, p), 0.2);
});
test("generic tier: price at or above the threshold uses the high markup", () => {
  const p = pricingFromRow({
    currency: "NGN",
    fx_rate_to_ngn: 1,
    markup_percent: 0.2,
    markup_percent_high: 0.13,
    markup_threshold_ngn: 5000,
  });
  assert.equal(sellingPricePer1k(5000, p), 5650);
  assert.equal(sellingPricePer1k(8000, p), 9040);
  assert.equal(markupFor(5000, p), 0.13);
});
test("a half-set tier is ignored (normal markup only)", () => {
  const p = pricingFromRow({
    currency: "NGN",
    markup_percent: 0.2,
    markup_percent_high: 0.13,
    markup_threshold_ngn: null,
  });
  assert.equal(sellingPricePer1k(9000, p), 10800);
});
test("unknown supplier falls back to the default 15%", () => {
  assert.equal(sellingPricePer1k(1000, pricingFromRow(null)), 1150);
});

test("the 15% markup gives 1,150 per 1,000 and 115 for 100 units", () => {
  const p = pricingFromRow({ currency: "NGN", fx_rate_to_ngn: 1, markup_percent: 0.15 });
  const per1k = sellingPricePer1k(1000, p);
  assert.equal(per1k, 1150);
  assert.equal((per1k * 100) / 1000, 115);
});
