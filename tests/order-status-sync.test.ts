import { test } from "node:test";
import assert from "node:assert/strict";
import { planStatusSync } from "../src/lib/order-status-sync.ts";

const open = { status: "processing", price: 100, quantity: 100, refunded_amount: 0, provider_status: "Pending" };

test("supplier Completed maps to internal completed with no refund", () => {
  const p = planStatusSync(open, { status: "Completed", remains: 0 });
  assert.equal(p.localStatus, "completed");
  assert.equal(p.localStatusChanged, true);
  assert.equal(p.refundAmount, 0);
  assert.equal(p.terminalProtected, false);
});

test("supplier Canceled maps to internal cancelled and full refund", () => {
  const p = planStatusSync(open, { status: "Canceled", remains: 100 });
  assert.equal(p.localStatus, "cancelled");
  assert.equal(p.refundAmount, 100);
  assert.equal(p.cancelledOrFailed, true);
});

test("supplier Failed maps to internal failed and full refund", () => {
  const p = planStatusSync(open, { status: "Failed" });
  assert.equal(p.localStatus, "failed");
  assert.equal(p.refundAmount, 100);
  assert.equal(p.cancelledOrFailed, true);
});

test("supplier Partial maps to internal partial, refunds undelivered units and recognises only delivered units", () => {
  const p = planStatusSync(open, { status: "Partial", remains: 40 });
  assert.equal(p.localStatus, "partial");
  assert.equal(p.refundAmount, 40);
  assert.match(p.refundReason, /60 of 100 delivered/);
});

test("supplier Partial with no delivered units becomes failed with full refund", () => {
  const p = planStatusSync(open, { status: "Partial", remains: 100 });
  assert.equal(p.localStatus, "failed");
  assert.equal(p.refundAmount, 100);
});

test("supplier Partial with all units delivered becomes completed with no refund", () => {
  const p = planStatusSync(open, { status: "Partial", remains: 0 });
  assert.equal(p.localStatus, "completed");
  assert.equal(p.refundAmount, 0);
});

test("supplier Partial without a delivery count stays partial with no automatic refund", () => {
  const p = planStatusSync(open, { status: "Partial" });
  assert.equal(p.localStatus, "partial");
  assert.equal(p.refundAmount, 0);
});

test("pending and in-progress keep the order open", () => {
  assert.equal(planStatusSync(open, { status: "Pending", remains: 100 }).localStatus, "pending");
  assert.equal(planStatusSync(open, { status: "In progress", remains: 50 }).localStatus, "processing");
});

test("a stale Pending reply cannot reopen a completed, cancelled or refunded order", () => {
  for (const status of ["completed", "partial", "cancelled", "failed", "refunded"]) {
    const p = planStatusSync({ ...open, status }, { status: "Pending", remains: 100 });
    assert.equal(p.localStatus, status);
    assert.equal(p.localStatusChanged, false);
    assert.equal(p.refundAmount, 0);
    assert.equal(p.terminalProtected, true);
  }
});

test("a late Completed reply cannot turn an already refunded order into a sale", () => {
  const p = planStatusSync({ ...open, status: "refunded", refunded_amount: 100 }, { status: "Completed" });
  assert.equal(p.localStatus, "refunded");
  assert.equal(p.localStatusChanged, false);
  assert.equal(p.refundAmount, 0);
  assert.equal(p.terminalProtected, true);
});

test("cancel requested marker stays while supplier still reports Pending", () => {
  const p = planStatusSync({ ...open, provider_status: "Cancel requested" }, { status: "Pending", remains: 100 });
  assert.equal(p.providerStatus, "Cancel requested");
  assert.equal(p.localStatus, "pending");
});

test("unknown supplier status does not change local status", () => {
  const p = planStatusSync(open, { status: "Something new" });
  assert.equal(p.localStatus, "processing");
  assert.equal(p.localStatusChanged, false);
  assert.equal(p.refundAmount, 0);
});
