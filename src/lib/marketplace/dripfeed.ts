export type DripfeedSettings = {
  runs: number;
  interval: number;
};

export type DripfeedCheck = { ok: true; batchQuantity: number } | { ok: false; error: string };

export const MIN_DRIPFEED_RUNS = 2;
export const MAX_DRIPFEED_RUNS = 100;
export const MIN_DRIPFEED_INTERVAL = 1;
export const MAX_DRIPFEED_INTERVAL = 10080;

/**
 * Validate a drip-feed configuration for a supplier service.
 * N1 Panel uses total quantity, number of runs (batches) and interval in minutes.
 * `quantity` must divide evenly so every batch has a whole number of units.
 */
export function validateDripfeed(input: {
  supported: boolean;
  quantity: number;
  runs: number;
  interval: number;
}): DripfeedCheck {
  if (!input.supported) {
    return { ok: false, error: "Drip-feed delivery is not available for this service." };
  }
  const quantity = Number(input.quantity);
  const runs = Number(input.runs);
  const interval = Number(input.interval);
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return { ok: false, error: "Enter a whole order quantity first." };
  }
  if (!Number.isInteger(runs) || runs < MIN_DRIPFEED_RUNS || runs > MAX_DRIPFEED_RUNS) {
    return {
      ok: false,
      error: `Choose between ${MIN_DRIPFEED_RUNS} and ${MAX_DRIPFEED_RUNS} batches.`,
    };
  }
  if (runs > quantity) {
    return { ok: false, error: "The number of batches cannot be more than the total quantity." };
  }
  if (quantity % runs !== 0) {
    return {
      ok: false,
      error:
        "Total quantity must divide evenly across the batches. Adjust the quantity or the number of batches.",
    };
  }
  if (
    !Number.isInteger(interval) ||
    interval < MIN_DRIPFEED_INTERVAL ||
    interval > MAX_DRIPFEED_INTERVAL
  ) {
    return {
      ok: false,
      error: "The interval must be a whole number from 1 minute to 10,080 minutes (7 days).",
    };
  }
  return { ok: true, batchQuantity: quantity / runs };
}

export function formatDripfeedInterval(minutes: number): string {
  const value = Math.max(1, Math.round(Number(minutes) || 1));
  if (value % 1440 === 0) return `${value / 1440} day${value === 1440 ? "" : "s"}`;
  if (value % 60 === 0) return `${value / 60} hour${value === 60 ? "" : "s"}`;
  return `${value} minute${value === 1 ? "" : "s"}`;
}

export function dripfeedSummary(
  dripfeed: boolean | null | undefined,
  runs: number | null | undefined,
  interval: number | null | undefined,
  batchQuantity?: number | null,
): string {
  if (!dripfeed || !runs || !interval) return "Standard";
  const batch =
    batchQuantity != null ? `${Number(batchQuantity).toLocaleString()} per batch · ` : "";
  return `Drip-feed · ${batch}${runs} batches every ${formatDripfeedInterval(Number(interval))}`;
}
