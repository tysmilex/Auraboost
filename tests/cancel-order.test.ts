import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkSupplierBeforeCancel,
  isOrderCancellable,
  localCancelIneligibleMessage,
  parseCancelResponse,
  supplierStatusKind,
} from "../src/lib/marketplace/cancel-rules.ts";

test("only pending or processing orders without a full refund can be cancelled", () => {
  assert.equal(isOrderCancellable("pending", 0, 100), true);
  assert.equal(isOrderCancellable("processing", 0, 100), true);
  assert.equal(isOrderCancellable("processing", 100, 100), false);
  assert.equal(isOrderCancellable("completed", 0, 100), false);
  assert.equal(isOrderCancellable("cancelled", 0, 100), false);
});

test("ineligible local statuses give a clear reason", () => {
  assert.equal(localCancelIneligibleMessage("pending", 0, 100), null);
  assert.equal(localCancelIneligibleMessage("processing", 0, 100), null);
  assert.match(localCancelIneligibleMessage("completed", 0, 100) ?? "", /completed/i);
  assert.match(localCancelIneligibleMessage("processing", 100, 100) ?? "", /already been refunded/i);
});

test("supplier status names are normalised", () => {
  assert.equal(supplierStatusKind("Pending"), "pending");
  assert.equal(supplierStatusKind("In progress"), "started");
  assert.equal(supplierStatusKind("Processing"), "started");
  assert.equal(supplierStatusKind("Completed"), "completed");
  assert.equal(supplierStatusKind("Canceled"), "cancelled");
  assert.equal(supplierStatusKind("Partial"), "partial");
  assert.equal(supplierStatusKind("Failed"), "failed");
  assert.equal(supplierStatusKind("weird"), "unknown");
});

test("a pending supplier order that has not started is eligible", () => {
  const check = checkSupplierBeforeCancel({ status: "Pending", remains: "100", start_count: "" }, 100);
  assert.equal(check.eligible, true);
  assert.equal(check.kind, "pending");
});

test("a supplier order that has started is not eligible", () => {
  const started = checkSupplierBeforeCancel({ status: "In progress", remains: "100", start_count: "0" }, 100);
  assert.equal(started.eligible, false);
  assert.equal(started.kind, "started");
  assert.match(started.message, /already started/i);

  const partial = checkSupplierBeforeCancel({ status: "Pending", remains: "40", start_count: "0" }, 100);
  assert.equal(partial.eligible, false);
  assert.equal(partial.kind, "started");
});

test("completed, cancelled and failed supplier orders are reported accurately", () => {
  assert.equal(checkSupplierBeforeCancel({ status: "Completed", remains: "0" }, 100).kind, "completed");
  assert.equal(checkSupplierBeforeCancel({ status: "Canceled", charge: "0.00", remains: "100" }, 100).kind, "cancelled");
  assert.equal(checkSupplierBeforeCancel({ status: "Failed" }, 100).kind, "failed");
  assert.equal(checkSupplierBeforeCancel({ status: "Something else" }, 100).eligible, false);
});

test("N1 cancel response array is parsed", () => {
  assert.deepEqual(parseCancelResponse([{ order: 9, cancel: 1 }], "9"), { accepted: true, error: null });
  assert.deepEqual(parseCancelResponse([{ order: 9, cancel: 874520 }], "9"), { accepted: true, error: null });
  assert.deepEqual(parseCancelResponse([{ order: 9, cancel: "12" }], "9"), { accepted: true, error: null });
  assert.deepEqual(parseCancelResponse([{ order: 9, cancel: { error: "Incorrect order ID" } }], "9"), {
    accepted: false,
    error: "Incorrect order ID",
  });
  assert.deepEqual(parseCancelResponse([{ order: 9, cancel: 0 }], "9"), {
    accepted: false,
    error: "The supplier refused the cancellation.",
  });
  assert.deepEqual(parseCancelResponse([{ order: 10, cancel: 1 }], "9"), { accepted: true, error: null });
  assert.deepEqual(parseCancelResponse({ error: "Incorrect request" }, "9"), {
    accepted: false,
    error: "Incorrect request",
  });
});
