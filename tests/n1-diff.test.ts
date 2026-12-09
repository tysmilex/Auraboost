import { test } from "node:test";
import assert from "node:assert/strict";
import { mapN1Service, providerFingerprint } from "../src/lib/n1pricing.ts";
import { planSync } from "../src/lib/n1/n1-diff.ts";

const ROW = {
  service: 101,
  name: "Instagram Followers | 30 Days Refill",
  category: "Instagram Followers",
  rate: 2,
  min: 100,
  max: 20000,
  refill: true,
  cancel: true,
};

function fields(overrides: Record<string, unknown> = {}) {
  return mapN1Service({ ...ROW, ...overrides })!;
}

function existingFor(f: ReturnType<typeof fields>, extra: Record<string, unknown> = {}) {
  return {
    service_id: f.service_id,
    name: f.name,
    cost_per_1k: f.cost_per_1k,
    provider_fingerprint: providerFingerprint(f),
    is_published: false,
    ...extra,
  };
}

test("a new catalogue is planned as all new services", () => {
  const plan = planSync([], [fields(), fields({ service: 102 })]);
  assert.equal(plan.counts.newServices, 2);
  assert.equal(plan.rows.every((r) => r.isNew), true);
  assert.equal(plan.counts.missing, 0);
});

test("an unchanged service is not treated as a change", () => {
  const f = fields();
  const plan = planSync([existingFor(f)], [f]);
  assert.equal(plan.counts.newServices, 0);
  assert.equal(plan.counts.priceChanges, 0);
  assert.equal(plan.counts.detailChanges, 0);
  assert.equal(plan.counts.unchanged, 1);
});

test("a provider price change is found and the old price is kept", () => {
  const before = fields();
  const after = fields({ rate: 3 });
  const plan = planSync([existingFor(before)], [after]);
  assert.equal(plan.counts.priceChanges, 1);
  assert.equal(plan.rows[0].oldCost, 2);
  assert.equal(plan.rows[0].fields.cost_per_1k, 3);
  assert.equal(plan.rows[0].isNew, false);
});

test("a change of limits or refill is a detail change, not a price change", () => {
  const before = fields();
  const after = fields({ min: 500 });
  const plan = planSync([existingFor(before)], [after]);
  assert.equal(plan.counts.priceChanges, 0);
  assert.equal(plan.counts.detailChanges, 1);
  assert.equal(plan.rows[0].detailsMoved, true);
});

test("a service that disappears upstream is reported, never dropped", () => {
  const gone = fields({ service: 999 });
  const plan = planSync([existingFor(gone, { is_published: true })], [fields()]);
  assert.equal(plan.counts.missing, 1);
  assert.equal(plan.missing[0].service_id, "999");
  assert.equal(plan.missing[0].is_published, true);
});

test("the same service sent twice is imported once", () => {
  const plan = planSync([], [fields(), fields()]);
  assert.equal(plan.counts.newServices, 1);
  assert.equal(plan.rows.length, 1);
});

test("a published service keeps its published flag through a price change", () => {
  const before = fields();
  const plan = planSync([existingFor(before, { is_published: true })], [fields({ rate: 5 })]);
  assert.equal(plan.rows[0].published, true);
});
