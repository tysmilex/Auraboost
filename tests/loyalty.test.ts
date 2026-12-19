import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BADGE_DEFINITIONS,
  badgeDefinition,
  levelForSpend,
  loyaltyProgress,
  normalizeLevels,
  validateThresholds,
} from "../src/lib/loyalty/levels.ts";

const LEVELS = [
  { code: "starter", name: "Starter", level_order: 1, min_spend_ngn: 0, color: "#64748b" },
  { code: "bronze", name: "Bronze", level_order: 2, min_spend_ngn: 25000, color: "#b45309" },
  { code: "silver", name: "Silver", level_order: 3, min_spend_ngn: 100000, color: "#64748b" },
  { code: "gold", name: "Gold", level_order: 4, min_spend_ngn: 300000, color: "#ca8a04" },
  { code: "platinum", name: "Platinum", level_order: 5, min_spend_ngn: 750000, color: "#7c3aed" },
  { code: "diamond", name: "Diamond", level_order: 6, min_spend_ngn: 2000000, color: "#0891b2" },
];

test("levels sort by threshold, not input order", () => {
  const sorted = normalizeLevels([...LEVELS].reverse());
  assert.deepEqual(
    sorted.map((l) => l.code),
    ["starter", "bronze", "silver", "gold", "platinum", "diamond"],
  );
});

test("level for spend uses actual thresholds and boundaries", () => {
  assert.equal(levelForSpend(0, LEVELS)?.code, "starter");
  assert.equal(levelForSpend(24999.99, LEVELS)?.code, "starter");
  assert.equal(levelForSpend(25000, LEVELS)?.code, "bronze");
  assert.equal(levelForSpend(100000, LEVELS)?.code, "silver");
  assert.equal(levelForSpend(299999, LEVELS)?.code, "silver");
  assert.equal(levelForSpend(300000, LEVELS)?.code, "gold");
  assert.equal(levelForSpend(750000, LEVELS)?.code, "platinum");
  assert.equal(levelForSpend(2000000, LEVELS)?.code, "diamond");
  assert.equal(levelForSpend(99999999, LEVELS)?.code, "diamond");
});

test("progress reports remaining amount and percentage within the current band", () => {
  const progress = loyaltyProgress(62500, LEVELS);
  assert.equal(progress.current?.code, "bronze");
  assert.equal(progress.next?.code, "silver");
  assert.equal(progress.remaining, 37500);
  assert.equal(progress.percent, 50);
});

test("top level shows complete progress and no next level", () => {
  const progress = loyaltyProgress(2500000, LEVELS);
  assert.equal(progress.current?.code, "diamond");
  assert.equal(progress.next, null);
  assert.equal(progress.remaining, 0);
  assert.equal(progress.percent, 100);
});

test("threshold updates must stay ordered and Starter must be zero", () => {
  const unchanged = LEVELS.map((l) => ({ code: l.code, min_spend_ngn: l.min_spend_ngn }));
  assert.equal(validateThresholds(LEVELS, unchanged).ok, true);

  const unordered = unchanged.map((l) =>
    l.code === "silver" ? { ...l, min_spend_ngn: 20000 } : l,
  );
  assert.equal(validateThresholds(LEVELS, unordered).ok, false);

  const negative = unchanged.map((l) => (l.code === "bronze" ? { ...l, min_spend_ngn: -1 } : l));
  assert.equal(validateThresholds(LEVELS, negative).ok, false);

  const starterPaid = unchanged.map((l) =>
    l.code === "starter" ? { ...l, min_spend_ngn: 100 } : l,
  );
  assert.equal(validateThresholds(LEVELS, starterPaid).ok, false);
});

test("every membership level and achievement has a visible definition", () => {
  for (const level of LEVELS) {
    assert.ok(
      BADGE_DEFINITIONS.some((b) => b.code === level.code),
      `missing badge for ${level.code}`,
    );
  }
  assert.equal(badgeDefinition("first_order").name, "First Order");
  assert.equal(badgeDefinition("repeat_customer").kind, "achievement");
  assert.equal(badgeDefinition("long_term_customer").kind, "achievement");
});
