/**
 * Compare the services N1 Panel sends with the services we already imported.
 *
 * Pure code, no database and no network, so the rules can be tested directly.
 * The sync itself never deletes an imported service: a service that disappears
 * upstream is reported as "missing" and flagged, because deleting it would also
 * throw away an administrator's approval and price history.
 */
import type { N1ServiceFields } from "@/lib/n1pricing";
import { priceChanged, providerFingerprint } from "@/lib/n1pricing";

export type ExistingService = {
  service_id: string;
  name: string | null;
  cost_per_1k: number | string | null;
  provider_fingerprint: string | null;
  is_published: boolean;
};

export type PlannedRow = {
  service_id: string;
  fields: N1ServiceFields;
  isNew: boolean;
  /** The provider changed the price per 1,000. */
  priceMoved: boolean;
  /** Something other than the price changed (name, limits, refill, delivery…). */
  detailsMoved: boolean;
  /** Was this service live for customers before this sync? */
  published: boolean;
  oldCost: number | null;
  fingerprint: string;
};

export type SyncPlan = {
  rows: PlannedRow[];
  /** Services we had before that the provider no longer lists. */
  missing: ExistingService[];
  counts: {
    newServices: number;
    priceChanges: number;
    detailChanges: number;
    unchanged: number;
    missing: number;
  };
};

export function planSync(existing: ExistingService[], incoming: N1ServiceFields[]): SyncPlan {
  const previous = new Map<string, ExistingService>();
  for (const row of existing) previous.set(String(row.service_id), row);

  const seen = new Set<string>();
  const rows: PlannedRow[] = [];

  for (const fields of incoming) {
    const id = String(fields.service_id);
    if (seen.has(id)) continue; // The panel sent the same service twice; keep the first.
    seen.add(id);

    const before = previous.get(id);
    const fingerprint = providerFingerprint(fields);
    const oldCost =
      before && before.cost_per_1k != null && Number.isFinite(Number(before.cost_per_1k))
        ? Number(before.cost_per_1k)
        : null;

    const priceMoved = before ? priceChanged(oldCost, fields.cost_per_1k) : false;
    const detailsMoved = before
      ? before.provider_fingerprint
        ? before.provider_fingerprint !== fingerprint
        : true
      : false;

    rows.push({
      service_id: id,
      fields,
      isNew: !before,
      priceMoved,
      detailsMoved,
      published: Boolean(before?.is_published),
      oldCost,
      fingerprint,
    });
  }

  const missing = existing.filter((row) => !seen.has(String(row.service_id)));

  return {
    rows,
    missing,
    counts: {
      newServices: rows.filter((r) => r.isNew).length,
      priceChanges: rows.filter((r) => r.priceMoved).length,
      detailChanges: rows.filter((r) => r.detailsMoved && !r.priceMoved).length,
      unchanged: rows.filter((r) => !r.isNew && !r.detailsMoved && !r.priceMoved).length,
      missing: missing.length,
    },
  };
}
