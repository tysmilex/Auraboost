/**
 * Background USD/NGN exchange-rate monitor (server only).
 *
 * - Checks AbokiRate every 5 seconds (public JSON feed, conditional request via ETag).
 * - Checks the Aboki Forex API when ABOKIFOREX_API_KEY is set, at most once every
 *   20 minutes (their plan allows 100 requests/day and rates update hourly).
 * - Applies a new rate only when a genuinely new valid selling rate arrives.
 * - Aura Boost rate = selected selling rate + ₦5, applied to providers,
 *   fx_rates (NGN), app_settings and legacy service prices.
 * - Never touches wallets, completed orders or customer balances.
 * - Keeps provider state and rate history in webhook_events (jsonb payload),
 *   so no new database table or column is needed.
 */

import {
  ABOKIFOREX_API_BASE_URL,
  ABOKIFOREX_POLL_MS,
  ABOKIRATE_API_URL,
  ABOKIRATE_POLL_MS,
  FX_ADDITION_NGN,
  FX_MAX_JUMP,
  PROVIDER_LABEL,
  auraRateFromSell,
  emptyProviderState,
  fetchAbokiForex,
  fetchAbokiRate,
  providerStatus,
  round2,
  round4,
  selectAuraRate,
  staleLimitFor,
  type ProviderId,
  type ProviderState,
  type SelectionResult,
} from "@/lib/aboki-fx";
import { pricingFromRow, sellingPricePer1k } from "@/lib/pricing";

const EVENT_PROVIDER = "fx-monitor";
const HEARTBEAT_MS = 10 * 60 * 1000;

type AppliedRate = {
  rate: number | null;
  provider: string | null;
  sell: number | null;
  updatedAt: string | null;
  source: string | null;
};

type MonitorState = {
  started: boolean;
  hydrated: boolean;
  hydrating: Promise<void> | null;
  timer: ReturnType<typeof setTimeout> | null;
  busy: boolean;
  auto: boolean;
  autoCheckedAt: number;
  providers: Record<ProviderId, ProviderState>;
  applied: AppliedRate;
  etag: string | null;
  nextForexAt: number;
  fingerprints: Record<ProviderId, string>;
  lastHeartbeatAt: number;
  lastCycleAt: string | null;
  lastCycleError: string | null;
};

const STATE_KEY = "__auraboost_fx_monitor_v1__";

function initialState(): MonitorState {
  return {
    started: false,
    hydrated: false,
    hydrating: null,
    timer: null,
    busy: false,
    auto: true,
    autoCheckedAt: 0,
    providers: {
      abokirate: emptyProviderState("abokirate"),
      abokiforex: emptyProviderState("abokiforex"),
    },
    applied: { rate: null, provider: null, sell: null, updatedAt: null, source: null },
    etag: null,
    nextForexAt: 0,
    fingerprints: { abokirate: "", abokiforex: "" },
    lastHeartbeatAt: 0,
    lastCycleAt: null,
    lastCycleError: null,
  };
}

function monitorState(): MonitorState {
  const holder = globalThis as unknown as Record<string, MonitorState | undefined>;
  if (!holder[STATE_KEY]) holder[STATE_KEY] = initialState();
  return holder[STATE_KEY]!;
}

async function getDb(): Promise<any> {
  const mod = await import("@/integrations/supabase/client.server");
  return mod.supabaseAdmin as any;
}

async function loadAutoFlag(db: any): Promise<boolean> {
  try {
    const { data } = await db
      .from("app_settings")
      .select("fx_auto_display")
      .eq("id", 1)
      .maybeSingle();
    return data?.fx_auto_display !== false;
  } catch {
    return true;
  }
}

type PersistedProviderPayload = {
  provider: ProviderId;
  sell: number | null;
  buy: number | null;
  published_at: string | null;
  retrieved_at: string | null;
  source: string | null;
  last_success_at: string | null;
  last_attempt_at: string | null;
  last_error: string | null;
  status: string | null;
};

async function hydrate(): Promise<void> {
  const s = monitorState();
  if (s.hydrated) return;
  if (s.hydrating) return s.hydrating;
  s.hydrating = (async () => {
    try {
      const db = await getDb();
      const [provRes, stateRes, settingsRes] = await Promise.all([
        db
          .from("providers")
          .select("fx_rate_to_ngn, fx_source, fx_updated_at, fx_auto")
          .eq("currency", "USD")
          .eq("fx_auto", true)
          .order("created_at")
          .limit(1)
          .maybeSingle(),
        db
          .from("webhook_events")
          .select("reference, payload, created_at")
          .eq("provider", EVENT_PROVIDER)
          .eq("event_type", "provider_state")
          .order("created_at", { ascending: false })
          .limit(60),
        db
          .from("app_settings")
          .select("fx_auto_display, fx_rate_ngn_per_usd")
          .eq("id", 1)
          .maybeSingle(),
      ]);

      const prov = provRes?.data;
      if (prov && Number(prov.fx_rate_to_ngn) > 0) {
        const rate = round2(Number(prov.fx_rate_to_ngn));
        s.applied = {
          rate,
          provider: null,
          sell: round2(rate - FX_ADDITION_NGN),
          updatedAt: prov.fx_updated_at ?? null,
          source: prov.fx_source ?? null,
        };
      } else if (settingsRes?.data?.fx_rate_ngn_per_usd != null) {
        const rate = round2(Number(settingsRes.data.fx_rate_ngn_per_usd));
        if (rate > 0) {
          s.applied = {
            rate,
            provider: null,
            sell: round2(rate - FX_ADDITION_NGN),
            updatedAt: null,
            source: "saved rate",
          };
        }
      }

      if (settingsRes?.data) {
        s.auto = settingsRes.data.fx_auto_display !== false;
        s.autoCheckedAt = Date.now();
      }

      const seen: Record<string, boolean> = {};
      for (const row of (stateRes?.data ?? []) as any[]) {
        const payload = row?.payload as PersistedProviderPayload | null;
        const id = String(payload?.provider ?? row?.reference ?? "") as ProviderId;
        if (id !== "abokirate" && id !== "abokiforex") continue;
        if (seen[id]) continue;
        seen[id] = true;
        const quote =
          payload?.sell != null && Number.isFinite(Number(payload.sell))
            ? {
                provider: id,
                sell: Number(payload.sell),
                buy: payload.buy != null ? Number(payload.buy) : null,
                publishedAt: payload.published_at ?? null,
                retrievedAt: payload.retrieved_at ?? row.created_at,
                source: payload.source ?? PROVIDER_LABEL[id],
              }
            : null;
        s.providers[id] = {
          provider: id,
          quote,
          lastSuccessAt: payload?.last_success_at ?? null,
          lastAttemptAt: payload?.last_attempt_at ?? null,
          lastError: payload?.last_error ?? null,
        };
        s.fingerprints[id] = JSON.stringify([
          quote?.sell ?? null,
          quote?.buy ?? null,
          quote?.publishedAt ?? null,
          payload?.last_success_at ?? null,
          payload?.last_attempt_at ?? null,
          payload?.last_error ?? null,
        ]);
      }

      // Respect the Aboki Forex daily quota across restarts.
      const fState = s.providers.abokiforex;
      const lastAttempt = fState.lastAttemptAt ? Date.parse(fState.lastAttemptAt) : NaN;
      if (Number.isFinite(lastAttempt)) {
        s.nextForexAt = lastAttempt + ABOKIFOREX_POLL_MS;
      }
    } catch (e: any) {
      console.error("[fx-monitor] hydrate failed", e?.message ?? e);
    } finally {
      s.hydrated = true;
      s.hydrating = null;
    }
  })();
  return s.hydrating;
}

async function logEvent(
  db: any,
  row: {
    reference: string | null;
    event_type: string;
    payload: any;
    status: "ok" | "failed";
    error?: string | null;
  },
): Promise<void> {
  try {
    await db.from("webhook_events").insert({
      provider: EVENT_PROVIDER,
      reference: row.reference,
      event_type: row.event_type,
      payload: row.payload,
      status: row.status,
      error: row.error ? String(row.error).slice(0, 500) : null,
    });
  } catch (e: any) {
    console.error("[fx-monitor] could not write event", e?.message ?? e);
  }
}

async function persistProviderState(db: any, id: ProviderId): Promise<void> {
  const s = monitorState();
  const st = s.providers[id];
  const { status, outdated } = providerStatus(st);
  const fingerprint = JSON.stringify([
    st.quote?.sell ?? null,
    st.quote?.buy ?? null,
    st.quote?.publishedAt ?? null,
    st.lastSuccessAt,
    st.lastError,
    status,
  ]);
  const now = Date.now();
  const changed = fingerprint !== s.fingerprints[id];
  const heartbeat = now - s.lastHeartbeatAt > HEARTBEAT_MS;
  if (!changed && !heartbeat) return;
  s.fingerprints[id] = fingerprint;
  if (heartbeat) s.lastHeartbeatAt = now;
  const payload: PersistedProviderPayload = {
    provider: id,
    sell: st.quote?.sell ?? null,
    buy: st.quote?.buy ?? null,
    published_at: st.quote?.publishedAt ?? null,
    retrieved_at: st.quote?.retrievedAt ?? null,
    source: st.quote?.source ?? null,
    last_success_at: st.lastSuccessAt,
    last_attempt_at: st.lastAttemptAt,
    last_error: st.lastError,
    status: outdated ? "outdated" : status,
  };
  await logEvent(db, {
    reference: id,
    event_type: "provider_state",
    payload,
    status: st.lastError && !st.quote ? "failed" : "ok",
    error: st.lastError,
  });
}

async function pollAbokiRate(db: any, opts: { conditional?: boolean } = {}): Promise<void> {
  const s = monitorState();
  const st = s.providers.abokirate;
  const nowIso = new Date().toISOString();
  st.lastAttemptAt = nowIso;
  let result: Awaited<ReturnType<typeof fetchAbokiRate>>;
  try {
    result = await fetchAbokiRate(fetch, {
      etag: opts.conditional === false ? null : s.etag,
    });
  } catch (e: any) {
    result = { ok: false, error: `AbokiRate: ${String(e?.message ?? e)}` };
  }
  if (result.ok) {
    st.lastSuccessAt = nowIso;
    st.lastError = null;
    if (!result.notModified && result.quote) {
      st.quote = result.quote;
    } else if (st.quote) {
      st.quote = { ...st.quote, retrievedAt: nowIso };
    }
    if (result.etag) s.etag = result.etag;
  } else {
    st.lastError = result.error;
  }
  await persistProviderState(db, "abokirate");
}

async function pollAbokiForex(db: any): Promise<void> {
  const s = monitorState();
  const st = s.providers.abokiforex;
  const nowIso = new Date().toISOString();
  st.lastAttemptAt = nowIso;
  const key = process.env.ABOKIFOREX_API_KEY;
  let result: Awaited<ReturnType<typeof fetchAbokiForex>>;
  try {
    result = await fetchAbokiForex(key, fetch);
  } catch (e: any) {
    result = { ok: false, error: `Aboki Forex API: ${String(e?.message ?? e)}` };
  }
  if (result.ok) {
    st.lastSuccessAt = nowIso;
    st.lastError = null;
    if (!result.notModified && result.quote) st.quote = result.quote;
  } else {
    st.lastError = result.error;
  }
  const retry = !result.ok ? result.retryAfterMs ?? null : null;
  const wait = ABOKIFOREX_POLL_MS;
  s.nextForexAt = Date.now() + (retry != null ? Math.max(wait, retry) : wait);
  await persistProviderState(db, "abokiforex");
}

async function refreshLegacyServicePrices(db: any): Promise<number> {
  let updated = 0;
  try {
    const { data: providers } = await db
      .from("providers")
      .select("code, currency, fx_rate_to_ngn, markup_percent, markup_percent_high, markup_threshold_ngn")
      .eq("fx_auto", true)
      .eq("currency", "USD");
    for (const prov of (providers ?? []) as any[]) {
      const cfg = pricingFromRow(prov, 0.15);
      for (let from = 0; ; from += 500) {
        const { data: rows, error } = await db
          .from("services")
          .select("id, provider_price_usd")
          .eq("provider", prov.code)
          .eq("price_is_manual", false)
          .not("provider_price_usd", "is", null)
          .range(from, from + 499);
        if (error || !rows?.length) break;
        for (const row of rows as any[]) {
          const costUsd = Number(row.provider_price_usd);
          if (!Number.isFinite(costUsd)) continue;
          const pricePer1k = sellingPricePer1k(costUsd, cfg);
          const pricePerUnit = round4(pricePer1k / 1000);
          await db.from("services").update({ price_per_unit: pricePerUnit }).eq("id", row.id);
          updated += 1;
        }
        if (rows.length < 500) break;
      }
    }
  } catch (e: any) {
    console.error("[fx-monitor] service price refresh failed", e?.message ?? e);
  }
  return updated;
}

type ApplyOutcome = {
  applied: boolean;
  rate: number | null;
  previous: number | null;
  source: string;
  message: string;
  selection: SelectionResult;
};

async function applySelection(db: any, selection: SelectionResult): Promise<ApplyOutcome> {
  const s = monitorState();
  const previous = s.applied.rate;
  if (!selection.apply || selection.candidateAuraRate == null || selection.selectedSell == null) {
    return {
      applied: false,
      rate: previous,
      previous,
      source: s.applied.source ?? "",
      message: selection.message,
      selection,
    };
  }
  const rate = selection.candidateAuraRate;
  if (previous != null && Math.abs(rate - previous) < 0.005) {
    return {
      applied: false,
      rate: previous,
      previous,
      source: s.applied.source ?? "",
      message: `Rate unchanged at ₦${previous.toFixed(2)} (${selection.message})`,
      selection,
    };
  }

  const now = new Date().toISOString();
  const sell = selection.selectedSell;
  const providerId = selection.selectedProvider!;
  const providerName = PROVIDER_LABEL[providerId];
  const sourceLabel = `AuraBoost: ${providerName} selling rate ₦${sell.toFixed(2)} + ₦${FX_ADDITION_NGN}`;

  const { error: provErr } = await db
    .from("providers")
    .update({ fx_rate_to_ngn: rate, fx_updated_at: now, fx_source: sourceLabel })
    .eq("fx_auto", true)
    .eq("currency", "USD");
  if (provErr) {
    return {
      applied: false,
      rate: previous,
      previous,
      source: s.applied.source ?? "",
      message: `Could not save the rate for the supplier: ${provErr.message}`,
      selection,
    };
  }

  await db
    .from("app_settings")
    .update({ fx_rate_ngn_per_usd: rate, fx_rate_updated_at: now })
    .eq("id", 1);

  await db.from("fx_rates").upsert(
    {
      currency: "NGN",
      rate_per_usd: rate,
      source: sourceLabel,
      is_manual: false,
      updated_at: now,
    },
    { onConflict: "currency" },
  );

  const servicesUpdated = await refreshLegacyServicePrices(db);

  const rState = s.providers.abokirate;
  const fState = s.providers.abokiforex;
  await logEvent(db, {
    reference: "USD/NGN",
    event_type: "rate_change",
    status: "ok",
    payload: {
      previous_rate: previous,
      new_rate: rate,
      selected_provider: providerId,
      selected_sell_rate: sell,
      additional_ngn: FX_ADDITION_NGN,
      published_at: selection.selectedPublishedAt,
      abokirate: {
        sell: rState.quote?.sell ?? null,
        buy: rState.quote?.buy ?? null,
        published_at: rState.quote?.publishedAt ?? null,
        last_success_at: rState.lastSuccessAt,
      },
      abokiforex: {
        sell: fState.quote?.sell ?? null,
        buy: fState.quote?.buy ?? null,
        published_at: fState.quote?.publishedAt ?? null,
        last_success_at: fState.lastSuccessAt,
      },
      discrepancy: selection.discrepancy,
      services_updated: servicesUpdated,
      applied_at: now,
    },
  });

  s.applied = { rate, provider: providerId, sell, updatedAt: now, source: sourceLabel };
  return {
    applied: true,
    rate,
    previous,
    source: sourceLabel,
    message: `Aura Boost rate set to ₦${rate.toFixed(2)} = ${providerName} selling rate ₦${sell.toFixed(
      2,
    )} + ₦${FX_ADDITION_NGN}. ${servicesUpdated} legacy service price(s) updated. Wallets and existing orders were not changed.`,
    selection,
  };
}

async function evaluate(db: any): Promise<ApplyOutcome> {
  const s = monitorState();
  const selection = selectAuraRate({
    abokirate: s.providers.abokirate,
    abokiforex: s.providers.abokiforex,
    previousAuraRate: s.applied.rate,
  });
  s.lastCycleError = null;

  // First ever run with no saved rate: a flagged discrepancy still needs a working
  // rate; choose the primary executable feed (Aboki Forex API) when it is present.
  if (!selection.apply && selection.reason === "held_discrepancy" && s.applied.rate == null) {
    const fallback = selectAuraRate({
      abokirate: s.providers.abokirate,
      abokiforex: s.providers.abokiforex,
      previousAuraRate: null,
    });
    const chosen =
      s.providers.abokiforex.quote && s.providers.abokiforex.lastSuccessAt
        ? {
            ...fallback,
            selectedProvider: "abokiforex" as ProviderId,
            selectedSell: s.providers.abokiforex.quote.sell,
            candidateAuraRate: auraRateFromSell(s.providers.abokiforex.quote.sell),
            apply: true,
            reason: "ok" as const,
            message: `No previous rate existed; using the Aboki Forex API selling rate ₦${s.providers.abokiforex.quote.sell} + ₦${FX_ADDITION_NGN}. Sources disagree; check the dashboard warning.`,
          }
        : {
            ...fallback,
            selectedProvider: selection.selectedProvider,
            selectedSell: selection.selectedSell,
            candidateAuraRate: selection.candidateAuraRate,
            apply: selection.candidateAuraRate != null,
            reason: selection.candidateAuraRate != null ? ("ok" as const) : ("no_valid_rate" as const),
            message: `${selection.message} No previous rate existed; using the selected rate.`,
          };
    return applySelection(db, { ...chosen, discrepancy: selection.discrepancy });
  }

  return applySelection(db, selection);
}

async function tick(): Promise<void> {
  const s = monitorState();
  if (s.busy) return;
  s.busy = true;
  try {
    await hydrate();
    const db = await getDb();
    const now = Date.now();
    if (now - s.autoCheckedAt > 60_000) {
      s.auto = await loadAutoFlag(db);
      s.autoCheckedAt = now;
    }
    if (!s.auto) {
      s.lastCycleAt = new Date().toISOString();
      return;
    }
    await pollAbokiRate(db, { conditional: true });
    if (now >= s.nextForexAt) {
      await pollAbokiForex(db);
    }
    await evaluate(db);
    s.lastCycleAt = new Date().toISOString();
  } catch (e: any) {
    s.lastCycleError = String(e?.message ?? e);
    console.error("[fx-monitor] cycle failed", e?.message ?? e);
  } finally {
    s.busy = false;
  }
}

function scheduleNext(): void {
  const s = monitorState();
  if (!s.started) return;
  s.timer = setTimeout(async () => {
    await tick();
    scheduleNext();
  }, ABOKIRATE_POLL_MS);
  const t = s.timer as unknown as { unref?: () => void };
  if (t && typeof t.unref === "function") t.unref();
}

/** Start the in-process monitor once per server process. */
export function ensureFxMonitorStarted(): void {
  const s = monitorState();
  if (s.started) return;
  s.started = true;
  void (async () => {
    await hydrate();
    await tick();
    scheduleNext();
  })();
}

/** Trigger one immediate check (used after an admin re-enables automatic updates). */
export function triggerFxMonitorNow(): void {
  void tick();
}

function providerView(id: ProviderId) {
  const s = monitorState();
  const st = s.providers[id];
  const status = providerStatus(st, Date.now(), staleLimitFor(id));
  return {
    provider: id,
    label: PROVIDER_LABEL[id],
    sell: st.quote?.sell ?? null,
    buy: st.quote?.buy ?? null,
    publishedAt: st.quote?.publishedAt ?? null,
    retrievedAt: st.quote?.retrievedAt ?? null,
    lastSuccessAt: st.lastSuccessAt,
    lastAttemptAt: st.lastAttemptAt,
    lastError: st.lastError,
    status: status.status,
    outdated: status.outdated,
    sourceUrl: id === "abokirate" ? ABOKIRATE_API_URL : `${ABOKIFOREX_API_BASE_URL}/rates`,
    configured: id === "abokiforex" ? Boolean(String(process.env.ABOKIFOREX_API_KEY ?? "").trim()) : true,
  };
}

export type ExchangeRateMonitorSnapshot = {
  automaticUpdates: boolean;
  appliedRate: number | null;
  appliedProvider: string | null;
  appliedSellRate: number | null;
  appliedUpdatedAt: string | null;
  appliedSource: string | null;
  selectedProvider: ProviderId | null;
  selectedProviderLabel: string | null;
  selectedSellRate: number | null;
  selectedPublishedAt: string | null;
  candidateAuraRate: number | null;
  additionalNgn: number;
  discrepancy: SelectionResult["discrepancy"];
  held: boolean;
  reason: SelectionResult["reason"];
  message: string;
  providers: { abokirate: ReturnType<typeof providerView>; abokiforex: ReturnType<typeof providerView> };
  history: any[];
  lastCycleAt: string | null;
  lastCycleError: string | null;
  checkedAt: string;
};

/** Admin view: live provider state, current rate, warnings and rate history. */
export async function getExchangeRateMonitorSnapshot(): Promise<ExchangeRateMonitorSnapshot> {
  await hydrate();
  const s = monitorState();
  const db = await getDb();
  let appliedRate = s.applied.rate;
  let appliedUpdatedAt = s.applied.updatedAt;
  let appliedSource = s.applied.source;
  const [provRes, settingsRes, historyRes] = await Promise.all([
    db
      .from("providers")
      .select("fx_rate_to_ngn, fx_updated_at, fx_source")
      .eq("currency", "USD")
      .eq("fx_auto", true)
      .order("created_at")
      .limit(1)
      .maybeSingle(),
    db
      .from("app_settings")
      .select("fx_auto_display, fx_rate_ngn_per_usd")
      .eq("id", 1)
      .maybeSingle(),
    db
      .from("webhook_events")
      .select("created_at, payload")
      .eq("provider", EVENT_PROVIDER)
      .eq("event_type", "rate_change")
      .order("created_at", { ascending: false })
      .limit(30),
  ]);
  if (provRes?.data && Number(provRes.data.fx_rate_to_ngn) > 0) {
    appliedRate = round2(Number(provRes.data.fx_rate_to_ngn));
    appliedUpdatedAt = provRes.data.fx_updated_at ?? appliedUpdatedAt;
    appliedSource = provRes.data.fx_source ?? appliedSource;
  }
  if (settingsRes?.data) {
    s.auto = settingsRes.data.fx_auto_display !== false;
    s.autoCheckedAt = Date.now();
  }
  const selection = selectAuraRate({
    abokirate: s.providers.abokirate,
    abokiforex: s.providers.abokiforex,
    previousAuraRate: appliedRate,
  });
  const held = !selection.apply && selection.candidateAuraRate != null;
  return {
    automaticUpdates: s.auto,
    appliedRate,
    appliedProvider:
      s.applied.rate === appliedRate ? s.applied.provider : null,
    appliedSellRate:
      s.applied.rate === appliedRate && s.applied.rate != null
        ? round2(appliedRate! - FX_ADDITION_NGN)
        : appliedRate != null
          ? round2(appliedRate - FX_ADDITION_NGN)
          : null,
    appliedUpdatedAt,
    appliedSource,
    selectedProvider: selection.selectedProvider,
    selectedProviderLabel: selection.selectedProvider
      ? PROVIDER_LABEL[selection.selectedProvider]
      : null,
    selectedSellRate: selection.selectedSell,
    selectedPublishedAt: selection.selectedPublishedAt,
    candidateAuraRate: selection.candidateAuraRate,
    additionalNgn: FX_ADDITION_NGN,
    discrepancy: selection.discrepancy,
    held,
    reason: selection.reason,
    message: selection.message,
    providers: {
      abokirate: providerView("abokirate"),
      abokiforex: providerView("abokiforex"),
    },
    history: (historyRes?.data ?? []).map((row: any) => ({
      createdAt: row.created_at,
      ...(row.payload ?? {}),
    })),
    lastCycleAt: s.lastCycleAt,
    lastCycleError: s.lastCycleError,
    checkedAt: new Date().toISOString(),
  };
}

export type ManualRefreshResult = {
  ok: boolean;
  applied: boolean;
  rate: number | null;
  previous: number | null;
  source: string;
  message: string;
  selection: SelectionResult;
};

/** Admin manual refresh: fetch both sources now and apply the verified rate once. */
export async function runManualExchangeRateRefresh(): Promise<ManualRefreshResult> {
  const s = monitorState();
  if (s.busy) {
    return {
      ok: false,
      applied: false,
      rate: s.applied.rate,
      previous: s.applied.rate,
      source: s.applied.source ?? "",
      message: "A rate check is already running. Try again in a moment.",
      selection: selectAuraRate({
        abokirate: s.providers.abokirate,
        abokiforex: s.providers.abokiforex,
        previousAuraRate: s.applied.rate,
      }),
    };
  }
  s.busy = true;
  try {
    await hydrate();
    const db = await getDb();
    await pollAbokiRate(db, { conditional: false });
    await pollAbokiForex(db);
    const outcome = await evaluate(db);
    s.lastCycleAt = new Date().toISOString();
    return {
      ok: outcome.selection.apply && outcome.selection.reason === "ok",
      applied: outcome.applied,
      rate: outcome.rate,
      previous: outcome.previous,
      source: outcome.source,
      message: outcome.message,
      selection: outcome.selection,
    };
  } catch (e: any) {
    const message = String(e?.message ?? e);
    s.lastCycleError = message;
    return {
      ok: false,
      applied: false,
      rate: s.applied.rate,
      previous: s.applied.rate,
      source: s.applied.source ?? "",
      message: `Rate refresh failed: ${message}`,
      selection: selectAuraRate({
        abokirate: s.providers.abokirate,
        abokiforex: s.providers.abokiforex,
        previousAuraRate: s.applied.rate,
      }),
    };
  } finally {
    s.busy = false;
  }
}

/** Scheduled hook (/api/public/hooks/sync-fx-rate): one normal cycle, respecting the auto switch. */
export async function runScheduledExchangeRateUpdate(): Promise<{
  ok: boolean;
  applied: boolean;
  automaticUpdates: boolean;
  rate: number | null;
  message: string;
}> {
  const s = monitorState();
  await hydrate();
  await tick();
  const snap = await getExchangeRateMonitorSnapshot();
  return {
    ok: !s.lastCycleError,
    applied: false,
    automaticUpdates: snap.automaticUpdates,
    rate: snap.appliedRate,
    message: snap.automaticUpdates
      ? `Checked AbokiRate${snap.providers.abokiforex.configured ? " and Aboki Forex" : ""}. ${snap.message}`
      : "Automatic rate updates are switched off in the admin dashboard.",
  };
}

export function setMonitorAutoInMemory(enabled: boolean): void {
  const s = monitorState();
  s.auto = enabled;
  s.autoCheckedAt = Date.now();
}

/** Test/debug helper: the current state shape without touching the database. */
export function __monitorStateForTests(): MonitorState {
  return monitorState();
}

/** Keep the unused import referenced for future UI checks (API base used in providerView). */
export const FX_MONITOR_REFERENCE = {
  abokiRatePollMs: ABOKIRATE_POLL_MS,
  abokiForexPollMs: ABOKIFOREX_POLL_MS,
  maxJump: FX_MAX_JUMP,
};
