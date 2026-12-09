import { test } from "node:test";
import assert from "node:assert/strict";
import {
  N1_DEFAULT_MARKUP,
  detectPlatform,
  mapN1Service,
  markupAmountUsd,
  parseDays,
  priceChanged,
  priceIsConsistent,
  providerFingerprint,
  sellingPriceUsd,
} from "../src/lib/n1pricing.ts";

// A row in the shape the SMM v2 API returns from action=services.
const ROW = {
  service: 1234,
  name: "Instagram Followers | Real | 30 Days Refill",
  type: "Default",
  category: "Instagram Followers",
  rate: 10,
  min: 100,
  max: 50000,
  refill: true,
  cancel: true,
  dripfeed: false,
};

test("the default markup is 25%", () => {
  assert.equal(N1_DEFAULT_MARKUP, 0.25);
});

test("selling price is the provider price plus 25%", () => {
  assert.equal(sellingPriceUsd(1), 1.25);
  assert.equal(sellingPriceUsd(2), 2.5);
  assert.equal(sellingPriceUsd(10), 12.5);
  assert.equal(sellingPriceUsd(100), 125);
});

test("the markup amount is shown separately", () => {
  assert.equal(markupAmountUsd(10), 2.5);
  assert.equal(markupAmountUsd(50), 12.5);
});

test("a stored selling price is checked against the rule, so the markup is never doubled", () => {
  // 10 -> 12.5 is correct once. 10 -> 15.625 would be a second markup.
  assert.equal(priceIsConsistent(10, 12.5), true);
  assert.equal(priceIsConsistent(10, 15.625), false);
});

test("a v2 service row is mapped without inventing data", () => {
  const fields = mapN1Service(ROW);
  assert.ok(fields);
  assert.equal(fields!.service_id, "1234");
  assert.equal(fields!.cost_per_1k, 10);
  assert.equal(fields!.min_order, 100);
  assert.equal(fields!.max_order, 50000);
  assert.equal(fields!.refill, true);
  assert.equal(fields!.cancellable, true);
  assert.equal(fields!.platform, "Instagram");
  assert.equal(fields!.refill_days, 30);
  // Keys the panel did not send stay empty, they are not invented.
  assert.equal(fields!.start_time, null);
  assert.equal(fields!.delivery_time, null);
  assert.equal(fields!.drop_info, null);
});

test("a row without an id or price is rejected", () => {
  assert.equal(mapN1Service({ name: "No id", rate: 5 }), null);
  assert.equal(mapN1Service({ service: 9, name: "No price" }), null);
});

test("minimum and maximum are sane", () => {
  const fields = mapN1Service({ service: 1, name: "x", rate: 1, min: 0, max: 0 });
  assert.equal(fields!.min_order, 1);
  assert.equal(fields!.max_order, 1);
});

test("extra keys are used when the panel sends them", () => {
  const fields = mapN1Service({ ...ROW, start_time: "0-1 hour", speed: "fast", drop: "up to 10%" });
  assert.equal(fields!.start_time, "0-1 hour");
  assert.equal(fields!.delivery_speed, "fast");
  assert.equal(fields!.drop_info, "up to 10%");
});

test("refill days are read from plain text", () => {
  assert.equal(parseDays("30"), 30);
  assert.equal(parseDays("30 days"), 30);
  assert.equal(parseDays("120 Day Refill"), 120);
  assert.equal(parseDays("no refill"), null);
});

test("platform detection falls back honestly", () => {
  assert.equal(detectPlatform("Instagram Followers", ""), "Instagram");
  assert.equal(detectPlatform("TikTok Views", ""), "TikTok");
  assert.equal(detectPlatform("Something odd", "Mystery boost"), "Other");
});

test("a provider price change is detected, a rounding noise is not", () => {
  assert.equal(priceChanged(10, 10), false);
  assert.equal(priceChanged(10, 12), true);
  assert.equal(priceChanged(null, 12), false);
});

test("the fingerprint changes when provider data changes", () => {
  const a = mapN1Service(ROW)!;
  const b = mapN1Service({ ...ROW, rate: 12 })!;
  const c = mapN1Service({ ...ROW })!;
  assert.notEqual(providerFingerprint(a), providerFingerprint(b));
  assert.equal(providerFingerprint(a), providerFingerprint(c));
});
