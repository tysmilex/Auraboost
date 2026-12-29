import test from "node:test";
import assert from "node:assert/strict";
import { buildServiceFacts, parseSpeed } from "../src/lib/marketplace/service-details.ts";
import { orderChargeNgn, validateOrderLink, validateQuantity } from "../src/lib/marketplace/order-input.ts";

test("speed is read only when the supplier writes it", () => {
  assert.deepEqual(parseSpeed("Followers [Speed 20k Day]"), { text: "20K per day", perDay: 20_000 });
  assert.deepEqual(parseSpeed("Followers [Speed 40k-50k Day]"), { text: "40K–50K per day", perDay: 40_000 });
  assert.deepEqual(parseSpeed("Followers [No Refill]"), { text: null, perDay: null });
});

test("service facts keep start, quality, drop and guarantee apart", () => {
  const facts = buildServiceFacts({
    name: "Instagram Followers - [Real Europe - 100k][Speed 20k Day][Start 0-1h][Refill 400D][Non Drop]",
    category: "Instagram Followers [Guaranteed]", platform: "Instagram", refill: true, refillDays: 400,
  });
  assert.equal(facts.startTime, "0–1 hours");
  assert.equal(facts.speed, "20K per day");
  assert.equal(facts.quality, "Real");
  assert.equal(facts.drop, "No drop stated");
  assert.equal(facts.guarantee, true);
  assert.equal(facts.guaranteeDays, 400);
  assert.equal(facts.avgDelivery, null);
  assert.ok(facts.conditions.some((line) => line.includes("400 days")));
});

test("a name claim is not a guarantee when the API flag is off", () => {
  const facts = buildServiceFacts({ name: "Instagram Followers [Refill 30 Days]", category: "Instagram Followers [Guaranteed]", platform: "Instagram", refill: false, refillDays: 30 });
  assert.equal(facts.guarantee, false);
  assert.equal(facts.guaranteeDays, null);
  assert.ok(facts.conflict?.includes("does not enable refill"));
  assert.ok(facts.conditions.some((line) => line.includes("No refill")));
});

test("unknown facts are reported as unknown, not guessed", () => {
  const facts = buildServiceFacts({ name: "Telegram Post Views", category: "Telegram Post Views", platform: "Telegram", refill: false });
  assert.equal(facts.startTime, null);
  assert.equal(facts.speed, null);
  assert.equal(facts.quality, null);
  assert.equal(facts.drop, null);
  assert.equal(facts.avgDelivery, null);
});

test("a platform link is checked against that platform", () => {
  assert.equal(validateOrderLink("https://www.instagram.com/p/abc", "Instagram").ok, true);
  assert.equal(validateOrderLink("https://youtube.com/watch?v=1", "YouTube").ok, true);
  assert.equal(validateOrderLink("https://example.com/post", "Instagram").ok, false);
  assert.equal(validateOrderLink("https://example.com/landing", "Website").ok, true);
  assert.equal(validateOrderLink("@auraboost", "Telegram").ok, true);
  assert.equal(validateOrderLink("@abc", "Telegram").ok, false);
  assert.equal(validateOrderLink("javascript:alert(1)", "Instagram").ok, false);
});

test("quantity and charge rules are shared by the page and the server", () => {
  assert.equal(validateQuantity(10, 10, 100).ok, true);
  assert.equal(validateQuantity(9, 10, 100).ok, false);
  assert.equal(validateQuantity(1.5, 1, 100).ok, false);
  assert.equal(orderChargeNgn(1.85, 1000), 1.85);
  assert.equal(orderChargeNgn(0.0004, 100), 0);
  // Half a kobo rounds up, as the database does for numeric values.
  assert.equal(orderChargeNgn(924.1, 50), 46.21);
  assert.equal(orderChargeNgn(924.0956, 50), 46.2);
});
