import { test } from "node:test";
import assert from "node:assert/strict";
import { orderFinancials, summarizeOrderFinancials } from "../src/lib/financials.ts";

test("completed order counts full sales and profit after supplier cost", () => {
  const f = orderFinancials({ status: "completed", price: 120, provider_cost_ngn: 100 });
  assert.equal(f.recognisedRevenue, 120);
  assert.equal(f.supplierCost, 100);
  assert.equal(f.profit, 20);
  assert.equal(f.effectiveStatus, "completed");
});

test("pending and processing orders are not recognised", () => {
  for (const status of ["pending", "processing"]) {
    const f = orderFinancials({ status, price: 1000, provider_cost_ngn: 800 });
    assert.equal(f.recognisedRevenue, 0);
    assert.equal(f.supplierCost, 0);
    assert.equal(f.profit, 0);
    assert.equal(f.recognised, false);
  }
});

test("failed, cancelled and fully refunded orders count ₦0 sales and profit", () => {
  const cancelled = orderFinancials({
    status: "cancelled",
    price: 1147,
    provider_cost_ngn: 998.75,
    refunded_amount: 1147,
  });
  assert.equal(cancelled.recognisedRevenue, 0);
  assert.equal(cancelled.profit, 0);
  assert.equal(cancelled.refundedAmount, 1147);

  const failed = orderFinancials({ status: "failed", price: 500, provider_cost_ngn: 400, refunded_amount: 0 });
  assert.equal(failed.recognisedRevenue, 0);
  assert.equal(failed.profit, 0);

  const refunded = orderFinancials({ status: "refunded", price: 500, provider_cost_ngn: 400, refunded_amount: 500 });
  assert.equal(refunded.recognisedRevenue, 0);
  assert.equal(refunded.profit, 0);

  // Legacy refunded row with no saved refunded_amount is still treated as a full refund.
  const legacyRefunded = orderFinancials({ status: "refunded", price: 500, provider_cost_ngn: 400 });
  assert.equal(legacyRefunded.refundedAmount, 500);
  assert.equal(legacyRefunded.recognisedRevenue, 0);
});

test("cancelled order is excluded even when no refunded amount was recorded", () => {
  const f = orderFinancials({ status: "cancelled", price: 1147, provider_cost_ngn: 900, refunded_amount: 0 });
  assert.equal(f.recognisedRevenue, 0);
  assert.equal(f.profit, 0);
});

test("refunded order excludes the refunded amount and reverses associated profit", () => {
  const f = orderFinancials({ status: "refunded", price: 100, provider_cost_ngn: 70, refunded_amount: 40 });
  assert.equal(f.recognisedRevenue, 60);
  assert.equal(f.supplierCost, 42);
  assert.equal(f.profit, 18);
  assert.equal(f.effectiveStatus, "partial");
});

test("completed order with a partial refund only recognises the remaining value", () => {
  const f = orderFinancials({ status: "completed", price: 100, provider_cost_ngn: 50, refunded_amount: 25 });
  assert.equal(f.recognisedRevenue, 75);
  assert.equal(f.supplierCost, 37.5);
  assert.equal(f.profit, 37.5);
  assert.equal(f.effectiveStatus, "partial");
});

test("partial order recognises delivered units, excludes undelivered units and matches supplier cost", () => {
  const f = orderFinancials({
    status: "partial",
    price: 100,
    provider_cost_ngn: 50,
    quantity: 100,
    remains: 60,
    refunded_amount: 60,
  });
  assert.equal(f.recognisedRevenue, 40);
  assert.equal(f.supplierCost, 20);
  assert.equal(f.profit, 20);
  assert.equal(f.effectiveStatus, "partial");
});

test("partial order with zero successful delivery is ₦0 sales and profit", () => {
  const f = orderFinancials({
    status: "partial",
    price: 100,
    provider_cost_ngn: 50,
    quantity: 100,
    remains: 100,
    refunded_amount: 100,
  });
  assert.equal(f.recognisedRevenue, 0);
  assert.equal(f.profit, 0);
});

test("completed order wrongly showing zero delivery is forced to ₦0", () => {
  const f = orderFinancials({
    status: "completed",
    price: 100,
    provider_cost_ngn: 50,
    quantity: 100,
    remains: 100,
  });
  assert.equal(f.recognisedRevenue, 0);
  assert.equal(f.profit, 0);
});

test("missing supplier cost is reported as unknown and does not inflate profit", () => {
  const f = orderFinancials({ status: "completed", price: 100, provider_cost_ngn: null });
  assert.equal(f.recognisedRevenue, 100);
  assert.equal(f.costKnown, false);
  assert.equal(f.profit, null);
  assert.equal(f.supplierCost, 0);

  const s = summarizeOrderFinancials([{ status: "completed", price: 100, provider_cost_ngn: null }]);
  assert.equal(s.revenue, 100);
  assert.equal(s.profit, 0);
  assert.equal(s.unknownCostOrders, 1);
  assert.equal(s.unknownCostRevenue, 100);
});

test("summary of the four cancelled and refunded live orders gives ₦0 sales and ₦0 profit", () => {
  const orders = [
    { status: "cancelled", price: 371.07, provider_cost_ngn: 322.67, refunded_amount: 371.07 },
    { status: "cancelled", price: 378.13, provider_cost_ngn: 302.51, refunded_amount: 378.13 },
    { status: "cancelled", price: 189.07, provider_cost_ngn: 151.25, refunded_amount: 189.07 },
    { status: "cancelled", price: 189.07, provider_cost_ngn: 151.25, refunded_amount: 189.07 },
  ];
  const s = summarizeOrderFinancials(orders);
  assert.equal(s.revenue, 0);
  assert.equal(s.supplierCost, 0);
  assert.equal(s.profit, 0);
  assert.equal(s.recognisedCount, 0);
  assert.equal(s.counts.cancelled, 4);
  assert.equal(s.refundedAmount, 1127.34);
  assert.equal(s.excludedValue, 1127.34);
});

test("mixed portfolio recognises only successful completed and partial value", () => {
  const orders = [
    { status: "completed", price: 200, provider_cost_ngn: 150 },
    { status: "partial", price: 100, provider_cost_ngn: 60, quantity: 10, remains: 5, refunded_amount: 50 },
    { status: "pending", price: 300, provider_cost_ngn: 200 },
    { status: "processing", price: 400, provider_cost_ngn: 300 },
    { status: "failed", price: 250, provider_cost_ngn: 200, refunded_amount: 250 },
    { status: "cancelled", price: 180, provider_cost_ngn: 120, refunded_amount: 180 },
    { status: "refunded", price: 90, provider_cost_ngn: 70, refunded_amount: 90 },
  ];
  const s = summarizeOrderFinancials(orders);
  // Completed 200 + partial 50 delivered = 250 revenue.
  assert.equal(s.revenue, 250);
  // Cost: 150 + 30 = 180. Profit: 50 + 20 = 70.
  assert.equal(s.supplierCost, 180);
  assert.equal(s.profit, 70);
  assert.equal(s.recognisedCount, 2);
  assert.equal(s.refundedAmount, 570);
  assert.equal(s.counts.completed, 1);
  assert.equal(s.counts.partial, 1);
  assert.equal(s.counts.pending, 1);
  assert.equal(s.counts.processing, 1);
  assert.equal(s.counts.failed, 1);
  assert.equal(s.counts.cancelled, 1);
  assert.equal(s.counts.refunded, 1);
});
