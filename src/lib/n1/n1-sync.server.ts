/**
 * N1 Panel catalogue sync (server-only).
 *
 * Import only. Nothing here publishes a service to customers: imported rows
 * arrive with approved = false, enabled = false, is_published = false and stay
 * hidden until an administrator reviews and publishes them.
 *
 * What a sync does:
 *   - reads the provider catalogue (action=services)
 *   - inserts services we do not have yet
 *   - updates the provider-owned fields of services that changed
 *   - records every price change in provider_service_price_history
 *   - never overwrites customer_name, customer_description, review_note,
 *     approved, enabled or is_published
 *   - never deletes a service: one that disappears upstream is flagged
 *     "unavailable" and, if it was live, its product is switched off
 */
import { supabaseAdmin as supabaseAdminTyped } from "@/integrations/supabase/client.server";
import { N1_DEFAULT_MARKUP, mapN1Service, type N1ServiceFields } from "@/lib/n1pricing";
import { planSync, type ExistingService } from "./n1-diff";

export const N1_CODE = "n1panel";
const CHUNK = 200;
const ALERT_LIMIT = 100;

const db = () => supabaseAdminTyped as any;

export type N1Provider = {
  id: string;
  code: string;
  name: string;
  api_url: string;
  api_key_env: string | null;
  is_active: boolean;
  currency: string | null;
  markup_percent: number | string | null;
  fx_rate_to_ngn: number | string | null;
  services_synced_at: string | null;
  balance: number | string | null;
  balance_currency: string | null;
  balance_updated_at: string | null;
  last_error: string | null;
  last_error_at: string | null;
  last_success_at: string | null;
  last_sync_status: string | null;
  last_sync_message: string | null;
  last_tested_at: string | null;
  last_test_ok: boolean | null;
  last_test_message: string | null;
};

export async function loadN1Provider(): Promise<N1Provider> {
  const { data, error } = await db().from("providers").select("*").eq("code", N1_CODE).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) {
    throw new Error(
      "The N1 Panel provider is not set up in this database. Run supabase/migrations/20261209130000_n1panel_catalogue.sql, then reload this page.",
    );
  }
  return data as N1Provider;
}

/** The markup actually used for N1 Panel: the provider row, else 15%. */
export function n1Markup(provider: N1Provider): number {
  const value = Number(provider.markup_percent);
  return Number.isFinite(value) && value >= 0 ? value : N1_DEFAULT_MARKUP;
}

/** Naira for one US dollar, as used by the charging rules. */
export function n1FxRate(provider: N1Provider): number {
  const value = Number(provider.fx_rate_to_ngn);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export type N1SyncResult = {
  upstream: number;
  created: number;
  updated: number;
  unchanged: number;
  missing: number;
  priceChanges: number;
  detailChanges: number;
  productsDisabled: number;
  markup: number;
  fxRateToNgn: number;
  ranAt: string;
  warnings: string[];
};

function extractServices(payload: any): any[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.services)) return payload.services;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

/** Fields owned by the provider. A sync may replace these and nothing else. */
function providerFields(fields: N1ServiceFields, fingerprint: string) {
  return {
    name: fields.name,
    category: fields.category,
    platform: fields.platform,
    service_type: fields.service_type,
    description: fields.provider_description,
    cost_per_1k: fields.cost_per_1k,
    min_order: fields.min_order,
    max_order: fields.max_order,
    refill: fields.refill,
    refill_days: fields.refill_days,
    cancellable: fields.cancellable,
    dripfeed: fields.dripfeed,
    start_time: fields.start_time,
    delivery_time: fields.delivery_time,
    delivery_speed: fields.delivery_speed,
    retention: fields.retention,
    drop_info: fields.drop_info,
    provider_fingerprint: fingerprint,
    availability: "available",
    last_seen_at: new Date().toISOString(),
  };
}

export async function syncN1Catalogue(options?: { dryRun?: boolean }): Promise<N1SyncResult> {
  const provider = await loadN1Provider();
  if (!provider.is_active) throw new Error("N1 Panel is switched off for this site. Turn it on in Providers first.");

  const { callProviderRaw } = await import("@/lib/providers/provider.server");
  const warnings: string[] = [];

  let payload: any;
  try {
    payload = await callProviderRaw(provider as any, { action: "services" });
  } catch (e: any) {
    const message = String(e?.message ?? e).slice(0, 500);
    await db()
      .from("providers")
      .update({
        last_error: message,
        last_error_at: new Date().toISOString(),
        last_sync_status: "failed",
        last_sync_message: message,
      })
      .eq("id", provider.id);
    throw e;
  }

  const raw = extractServices(payload);
  if (raw.length === 0) {
    throw new Error(
      "N1 Panel answered, but returned no services. Check that the API key has catalogue access, and that the URL is the v2 API endpoint.",
    );
  }

  const mapped: N1ServiceFields[] = [];
  let rejected = 0;
  for (const item of raw) {
    const fields = mapN1Service(item);
    if (fields) mapped.push(fields);
    else rejected += 1;
  }
  if (rejected > 0) warnings.push(`${rejected} row(s) had no usable id or price and were skipped.`);

  // Read every stored row in pages. The API returns at most 1,000 rows per
  // request, so one select would treat services 1,001 and later as new and try
  // to insert them a second time.
  const existingRows: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db()
      .from("provider_services")
      .select("id, service_id, name, cost_per_1k, provider_fingerprint, is_published, availability, approved, enabled")
      .eq("provider", N1_CODE)
      .order("service_id")
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    if (!data?.length) break;
    existingRows.push(...data);
    if (data.length < 1000) break;
  }

  const existing = existingRows as Array<
    ExistingService & { id: string; availability?: string; approved?: boolean; enabled?: boolean }
  >;
  const plan = planSync(existing, mapped);
  const now = new Date().toISOString();

  if (options?.dryRun) {
    return {
      upstream: raw.length,
      created: plan.counts.newServices,
      updated: plan.counts.priceChanges + plan.counts.detailChanges,
      unchanged: plan.counts.unchanged,
      missing: plan.counts.missing,
      priceChanges: plan.counts.priceChanges,
      detailChanges: plan.counts.detailChanges,
      productsDisabled: 0,
      markup: n1Markup(provider),
      fxRateToNgn: n1FxRate(provider),
      ranAt: now,
      warnings,
    };
  }

  // 1. New services: hidden, unapproved, not enabled, not published.
  const inserts = plan.rows
    .filter((row) => row.isNew)
    .map((row) => ({
      provider: N1_CODE,
      service_id: row.service_id,
      ...providerFields(row.fields, row.fingerprint),
      approved: false,
      enabled: false,
      is_published: false,
      previous_cost_per_1k: null,
      price_changed_at: null,
      raw: row.fields,
      last_synced_at: now,
    }));

  let created = 0;
  for (let i = 0; i < inserts.length; i += CHUNK) {
    const chunk = inserts.slice(i, i + CHUNK);
    const { error } = await db().from("provider_services").insert(chunk as any);
    if (error) throw new Error(`Could not save ${chunk.length} new services: ${error.message}`);
    created += chunk.length;
  }

  // 2. Changed services: provider-owned fields only.
  const idByServiceId = new Map<string, string>();
  for (const row of existing) idByServiceId.set(String(row.service_id), row.id);

  const changed = plan.rows.filter((row) => !row.isNew && (row.priceMoved || row.detailsMoved));
  let updated = 0;
  for (const row of changed) {
    const id = idByServiceId.get(row.service_id);
    if (!id) continue;
    const patch: Record<string, any> = {
      ...providerFields(row.fields, row.fingerprint),
      last_synced_at: now,
    };
    if (row.priceMoved) {
      patch.previous_cost_per_1k = row.oldCost;
      patch.price_changed_at = now;
    }
    const { error } = await db().from("provider_services").update(patch).eq("id", id);
    if (error) throw new Error(`Could not update service ${row.service_id}: ${error.message}`);
    updated += 1;
  }

  // 3. Mark every service we saw again as available and seen.
  const seenIds = plan.rows.map((row) => row.service_id);
  for (let i = 0; i < seenIds.length; i += CHUNK) {
    const chunk = seenIds.slice(i, i + CHUNK);
    await db()
      .from("provider_services")
      .update({ availability: "available", last_seen_at: now })
      .eq("provider", N1_CODE)
      .in("service_id", chunk);
  }

  // 4. Price history, so an old price can always be compared with the new one.
  const history = plan.rows
    .filter((row) => row.priceMoved)
    .map((row) => ({
      provider: N1_CODE,
      service_id: row.service_id,
      service_name: row.fields.name,
      old_cost: row.oldCost,
      new_cost: row.fields.cost_per_1k,
      currency: "USD",
      change_percent:
        row.oldCost && row.oldCost > 0
          ? Math.round(((row.fields.cost_per_1k - row.oldCost) / row.oldCost) * 10000) / 100
          : null,
      detected_at: now,
    }));

  for (let i = 0; i < history.length; i += CHUNK) {
    const { error } = await db()
      .from("provider_service_price_history")
      .insert(history.slice(i, i + CHUNK) as any);
    if (error) warnings.push(`Price history could not be saved: ${error.message}`);
  }

  // 5. Services the provider no longer lists: flag them, do not delete them.
  let productsDisabled = 0;
  const missingIds = plan.missing.map((row) => String(row.service_id));
  for (let i = 0; i < missingIds.length; i += CHUNK) {
    const chunk = missingIds.slice(i, i + CHUNK);
    await db()
      .from("provider_services")
      .update({ availability: "unavailable", unavailable_at: now })
      .eq("provider", N1_CODE)
      .in("service_id", chunk);

    const live = plan.missing
      .filter((row) => row.is_published)
      .map((row) => String(row.service_id))
      .filter((id) => chunk.includes(id));

    if (live.length) {
      const { error } = await db()
        .from("products")
        .update({ is_active: false, disabled_reason: "N1 Panel stopped listing this service" })
        .eq("provider", N1_CODE)
        .in("provider_service_id", live);
      if (!error) productsDisabled += live.length;
      await db()
        .from("provider_services")
        .update({ is_published: false })
        .eq("provider", N1_CODE)
        .in("service_id", live);
    }
  }

  // 6. Tell the administrator what changed.
  const alerts: Array<Record<string, any>> = [];
  if (plan.counts.newServices > 0) {
    alerts.push({
      provider: N1_CODE,
      kind: "new_service",
      service_name: `${plan.counts.newServices} new service(s)`,
      details: { count: plan.counts.newServices },
    });
  }
  const priceAlerts = plan.rows.filter((row) => row.priceMoved && row.published).slice(0, ALERT_LIMIT);
  for (const row of priceAlerts) {
    alerts.push({
      provider: N1_CODE,
      kind: "price_change",
      service_id: row.service_id,
      service_name: row.fields.name,
      details: { old_cost: row.oldCost, new_cost: row.fields.cost_per_1k },
    });
  }
  for (const row of plan.missing.slice(0, ALERT_LIMIT)) {
    alerts.push({
      provider: N1_CODE,
      kind: "removed",
      service_id: String(row.service_id),
      service_name: row.name,
      details: { was_live: Boolean(row.is_published) },
    });
  }
  if (alerts.length) {
    const { error } = await db().from("catalogue_alerts").insert(alerts as any);
    if (error) warnings.push(`Alerts could not be saved: ${error.message}`);
  }

  await db()
    .from("providers")
    .update({
      services_synced_at: now,
      last_success_at: now,
      last_error: null,
      last_error_at: null,
      last_sync_status: "success",
      last_sync_message: `${raw.length} listed, ${created} new, ${updated} updated, ${plan.counts.missing} unavailable`,
    })
    .eq("id", provider.id);

  return {
    upstream: raw.length,
    created,
    updated,
    unchanged: plan.counts.unchanged,
    missing: plan.counts.missing,
    priceChanges: plan.counts.priceChanges,
    detailChanges: plan.counts.detailChanges,
    productsDisabled,
    markup: n1Markup(provider),
    fxRateToNgn: n1FxRate(provider),
    ranAt: now,
    warnings,
  };
}

/** N1 Panel uses one credential source: the server-only provider_credentials table. */
export async function n1KeySource(provider: N1Provider): Promise<"database" | "none"> {
  const { data } = await db()
    .from("provider_credentials")
    .select("provider_id")
    .eq("provider_id", provider.id)
    .maybeSingle();
  return data ? "database" : "none";
}

/** Product row keyed to an imported N1 service, if it exists. */
export async function n1ProductFor(serviceId: string) {
  const { data } = await db()
    .from("products")
    .select("id, is_active, display_name, disabled_reason")
    .eq("provider", N1_CODE)
    .eq("provider_service_id", String(serviceId))
    .maybeSingle();
  return data ?? null;
}
