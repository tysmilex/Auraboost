export type LoyaltyLevel = {
  code: string;
  name: string;
  level_order: number;
  min_spend_ngn: number;
  color: string;
};

export type LoyaltyBadgeDef = {
  code: string;
  name: string;
  description: string;
  kind: "level" | "achievement";
};

export const BADGE_DEFINITIONS: LoyaltyBadgeDef[] = [
  {
    code: "starter",
    name: "Starter",
    description: "Joined the AuraBoost loyalty programme.",
    kind: "level",
  },
  {
    code: "bronze",
    name: "Bronze Member",
    description: "Reached the Bronze membership level.",
    kind: "level",
  },
  {
    code: "silver",
    name: "Silver Member",
    description: "Reached the Silver membership level.",
    kind: "level",
  },
  {
    code: "gold",
    name: "Gold Member",
    description: "Reached the Gold membership level.",
    kind: "level",
  },
  {
    code: "platinum",
    name: "Platinum Member",
    description: "Reached the Platinum membership level.",
    kind: "level",
  },
  {
    code: "diamond",
    name: "Diamond Member",
    description: "Reached the highest AuraBoost membership level.",
    kind: "level",
  },
  {
    code: "first_order",
    name: "First Order",
    description: "Completed your first AuraBoost order.",
    kind: "achievement",
  },
  {
    code: "repeat_customer",
    name: "Repeat Customer",
    description: "Completed three eligible orders.",
    kind: "achievement",
  },
  {
    code: "orders_10",
    name: "Ten Orders",
    description: "Completed ten eligible orders.",
    kind: "achievement",
  },
  {
    code: "consistent_customer",
    name: "Consistent Customer",
    description: "Completed eligible orders in three different months.",
    kind: "achievement",
  },
  {
    code: "long_term_customer",
    name: "Long-Term Customer",
    description: "An account at least 180 days old with a completed order.",
    kind: "achievement",
  },
];

export function badgeDefinition(code: string): LoyaltyBadgeDef {
  return (
    BADGE_DEFINITIONS.find((badge) => badge.code === code) ?? {
      code,
      name: code.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      description: "AuraBoost loyalty achievement.",
      kind: "achievement",
    }
  );
}

export function normalizeLevels(levels: LoyaltyLevel[]): LoyaltyLevel[] {
  return [...levels]
    .map((level) => ({ ...level, min_spend_ngn: Number(level.min_spend_ngn) }))
    .sort((a, b) => a.min_spend_ngn - b.min_spend_ngn || a.level_order - b.level_order);
}

export function levelForSpend(spend: number, levels: LoyaltyLevel[]): LoyaltyLevel | null {
  const sorted = normalizeLevels(levels);
  if (!sorted.length) return null;
  const value = Math.max(0, Number(spend) || 0);
  let current = sorted[0];
  for (const level of sorted) {
    if (level.min_spend_ngn <= value) current = level;
    else break;
  }
  return current;
}

export type LoyaltyProgress = {
  current: LoyaltyLevel | null;
  next: LoyaltyLevel | null;
  remaining: number;
  percent: number;
};

export function loyaltyProgress(spend: number, levels: LoyaltyLevel[]): LoyaltyProgress {
  const sorted = normalizeLevels(levels);
  const value = Math.max(0, Number(spend) || 0);
  const current = levelForSpend(value, sorted);
  if (!current) return { current: null, next: null, remaining: 0, percent: 0 };
  const next = sorted.find((level) => level.min_spend_ngn > current.min_spend_ngn) ?? null;
  if (!next) return { current, next: null, remaining: 0, percent: 100 };
  const span = next.min_spend_ngn - current.min_spend_ngn;
  const earned = value - current.min_spend_ngn;
  const percent = span > 0 ? Math.max(0, Math.min(100, Math.round((earned / span) * 100))) : 0;
  return {
    current,
    next,
    remaining: Math.max(0, Math.ceil(next.min_spend_ngn - value)),
    percent,
  };
}

/** Validate admin threshold updates. Levels keep their existing order and codes. */
export function validateThresholds(
  current: Array<{ code: string; level_order: number; min_spend_ngn: number }>,
  updates: Array<{ code: string; min_spend_ngn: number }>,
):
  | { ok: true; levels: Array<{ code: string; min_spend_ngn: number }> }
  | { ok: false; error: string } {
  if (!Array.isArray(updates) || updates.length !== current.length) {
    return { ok: false, error: "Send a threshold for every membership level." };
  }
  const byCode = new Map(updates.map((item) => [item.code, Number(item.min_spend_ngn)]));
  const ordered = [...current].sort((a, b) => a.level_order - b.level_order);
  const result: Array<{ code: string; min_spend_ngn: number }> = [];
  let previous = -1;
  for (const level of ordered) {
    if (!byCode.has(level.code))
      return { ok: false, error: `Missing threshold for ${level.code}.` };
    const value = byCode.get(level.code)!;
    if (!Number.isFinite(value) || value < 0) {
      return { ok: false, error: `${level.code} threshold must be a number of 0 or more.` };
    }
    if (value <= previous) {
      return { ok: false, error: "Each level threshold must be higher than the level below it." };
    }
    result.push({ code: level.code, min_spend_ngn: value });
    previous = value;
  }
  if (ordered[0]?.code === "starter" && result[0]?.min_spend_ngn !== 0) {
    return { ok: false, error: "Starter must start at ₦0." };
  }
  return { ok: true, levels: result };
}

export const NGN = (value: number | null | undefined) =>
  `₦${Number(value ?? 0).toLocaleString("en-NG", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
