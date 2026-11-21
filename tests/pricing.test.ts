import { test } from "node:test";
import assert from "node:assert/strict";
import { sellingPricePer1k, costInNgn, pricingFromRow, markupFor } from "../src/lib/pricing.ts";

// Same settings the live database uses
const THEKCLAUT = pricingFromRow({
  currency: "NGN",
  fx_rate_to_ngn: 1,
  markup_percent: 0.2,
  markup_percent_high: 0.13,
  markup_threshold_ngn: 5000,
});
const N1PANEL = (fx: number) =>
  pricingFromRow({
    currency: "USD",
    fx_rate_to_ngn: fx,
    markup_percent: 0.25,
    markup_percent_high: null,
    markup_threshold_ngn: null,
  });

test("TheKclaut: supplier price below N5,000 gets +20%", () => {
  assert.equal(sellingPricePer1k(1000, THEKCLAUT), 1200);
  assert.equal(sellingPricePer1k(4999, THEKCLAUT), 5998.8);
});
test("TheKclaut: supplier price of N5,000 and above gets +13%", () => {
  assert.equal(sellingPricePer1k(5000, THEKCLAUT), 5650);
  assert.equal(sellingPricePer1k(8000, THEKCLAUT), 9040);
});
test("TheKclaut: the boundary is exactly N5,000", () => {
  assert.equal(markupFor(4999.99, THEKCLAUT), 0.2);
  assert.equal(markupFor(5000, THEKCLAUT), 0.13);
});
test("N1Panel: dollars x today's rate x 1.25", () => {
  assert.equal(sellingPricePer1k(2.0, N1PANEL(1344.4702)), 3361.1755);
  assert.equal(sellingPricePer1k(0.5, N1PANEL(1344.4702)), 840.2939);
});
test("N1Panel: when the dollar rate changes, the price follows", () => {
  assert.equal(sellingPricePer1k(2.0, N1PANEL(1400)), 3500);
  assert.equal(costInNgn(2.0, N1PANEL(1400)), 2800);
});
test("N1Panel has no tier: a big dollar price still gets +25%", () => {
  assert.equal(sellingPricePer1k(10, N1PANEL(1400)), 17500); // N14,000 cost, still 25%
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
test("unknown supplier falls back to the default 20%", () => {
  assert.equal(sellingPricePer1k(1000, pricingFromRow(null)), 1200);
});
