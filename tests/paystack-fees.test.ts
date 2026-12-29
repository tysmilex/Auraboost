import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PAYSTACK_FEE_RATE,
  netProfitAfterFees,
  paystackFee,
  paystackFeesForPayments,
  sellsBelowCostAfterFees,
} from "../src/lib/paystack-fees.ts";

test("Paystack wallet deposit fee is 1.5% and is kept separate from the ₦5 rate adjustment", () => {
  assert.equal(PAYSTACK_FEE_RATE, 0.015);
  assert.equal(paystackFee(1000), 15);
  assert.equal(paystackFee(600), 9);
  assert.equal(paystackFee(0), 0);
});

test("actual profit subtracts supplier cost and the allocated fee exactly once", () => {
  const r = netProfitAfterFees({ revenueNgn: 1000, supplierCostNgn: 700 });
  assert.equal(r.fee, 15);
  assert.equal(r.netProfit, 285);
  // Passing the fee explicitly must give the same single deduction, never twice.
  const r2 = netProfitAfterFees({ revenueNgn: 1000, supplierCostNgn: 700, feeNgn: 15 });
  assert.equal(r2.netProfit, 285);
});

test("only successful Paystack deposits in the period are charged a fee", () => {
  const payments = [
    { status: "success", amount: 500, paid_at: "2026-12-23T06:34:23+00:00" },
    { status: "success", amount: 100, paid_at: "2026-12-23T06:09:43+00:00" },
    { status: "failed", amount: 9999, paid_at: "2026-12-23T07:00:00+00:00" },
    { status: "pending", amount: 5000, created_at: "2026-12-23T08:00:00+00:00" },
    { status: "success", amount: 800, paid_at: "2026-12-24T08:00:00+00:00" },
  ];
  const fee = paystackFeesForPayments(payments, "2026-12-23T00:00:00.000Z", "2026-12-23T23:59:59.999Z");
  assert.equal(fee, 9); // 1.5% of 600
  assert.equal(paystackFeesForPayments(payments, null, null), 21); // 1.5% of 1400
});

test("a service that sells below acquisition cost after fees is flagged", () => {
  // 1000 - 15 fee = 985, below 990 supplier cost.
  assert.equal(sellsBelowCostAfterFees(1000, 990), true);
  // 1000 - 15 fee = 985, above 980 supplier cost.
  assert.equal(sellsBelowCostAfterFees(1000, 980), false);
  // Normal 20% markup is comfortably above cost.
  assert.equal(sellsBelowCostAfterFees(1150, 1000), false);
  // Missing/zero cost cannot be judged.
  assert.equal(sellsBelowCostAfterFees(1000, 0), false);
});
