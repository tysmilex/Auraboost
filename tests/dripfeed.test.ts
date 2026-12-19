import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formatDripfeedInterval,
  validateDripfeed,
  dripfeedSummary,
} from "../src/lib/marketplace/dripfeed.ts";

test("drip-feed rejects services the supplier did not flag", () => {
  const result = validateDripfeed({ supported: false, quantity: 1000, runs: 5, interval: 30 });
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.error, /not available/i);
});

test("drip-feed accepts a valid even split", () => {
  const result = validateDripfeed({ supported: true, quantity: 1000, runs: 5, interval: 60 });
  assert.deepEqual(result, { ok: true, batchQuantity: 200 });
});

test("drip-feed rejects a quantity that does not divide evenly", () => {
  const result = validateDripfeed({ supported: true, quantity: 1001, runs: 5, interval: 60 });
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.error, /divide evenly/i);
});

test("drip-feed requires 2 to 100 whole batches", () => {
  assert.equal(
    validateDripfeed({ supported: true, quantity: 100, runs: 1, interval: 60 }).ok,
    false,
  );
  assert.equal(
    validateDripfeed({ supported: true, quantity: 100, runs: 101, interval: 60 }).ok,
    false,
  );
  assert.equal(
    validateDripfeed({ supported: true, quantity: 100, runs: 2.5, interval: 60 }).ok,
    false,
  );
  assert.equal(
    validateDripfeed({ supported: true, quantity: 100, runs: 100, interval: 60 }).ok,
    true,
  );
});

test("drip-feed cannot have more batches than units", () => {
  const result = validateDripfeed({ supported: true, quantity: 4, runs: 5, interval: 60 });
  assert.equal(result.ok, false);
});

test("drip-feed interval is 1 minute to 7 days", () => {
  assert.equal(
    validateDripfeed({ supported: true, quantity: 100, runs: 2, interval: 0 }).ok,
    false,
  );
  assert.equal(validateDripfeed({ supported: true, quantity: 100, runs: 2, interval: 1 }).ok, true);
  assert.equal(
    validateDripfeed({ supported: true, quantity: 100, runs: 2, interval: 10080 }).ok,
    true,
  );
  assert.equal(
    validateDripfeed({ supported: true, quantity: 100, runs: 2, interval: 10081 }).ok,
    false,
  );
});

test("drip-feed summary shows batches, size and readable interval", () => {
  assert.equal(formatDripfeedInterval(60), "1 hour");
  assert.equal(formatDripfeedInterval(180), "3 hours");
  assert.equal(formatDripfeedInterval(1440), "1 day");
  assert.equal(formatDripfeedInterval(45), "45 minutes");
  assert.equal(dripfeedSummary(false, null, null, null), "Standard");
  assert.equal(
    dripfeedSummary(true, 5, 60, 200),
    "Drip-feed · 200 per batch · 5 batches every 1 hour",
  );
});
