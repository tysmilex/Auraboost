/**
 * AbokiRate and Aboki Forex parallel-market USD/NGN rates.
 *
 * No database and no secrets live in this file, so it is easy to test.
 *
 * Source 1: AbokiRate public rate file  https://abokirate.app/api/rates
 *   { "USD": { "parallel": { "buy": 1493.24, "sell": 1497.99, "source": "abokiforex" },
 *              "official": { ... } }, ..., "fetched_at": "2026-12-28T21:37:55.903Z" }
 *   Only USD.parallel is read. The official (CBN) figure is never used.
 *
 * Source 2: Aboki Forex official API  https://abokiforexpaid.uc.r.appspot.com/_ah/api/forex/v1
 *   GET /rates  with header X-API-Key: <key>  (paid plan, hourly updates, 100 requests/day)
 *   { "timestamp": "...", "rates": { "USD": { "buy": 1545, "sell": 1555 } }, ... }
 *
 * Aura Boost rate = verified selling rate + exactly ₦5.
 */

export type ProviderId = "abokirate" | "abokiforex";

export const PROVIDER_LABEL: Record<ProviderId, string> = {
  abokirate: "AbokiRate",
  abokiforex: "Aboki Forex",
};

export const ABOKIRATE_API_URL = "https://abokirate.app/api/rates";
export const ABOKIFOREX_API_BASE_URL =
  "https://abokiforexpaid.uc.r.appspot.com/_ah/api/forex/v1";
export const ABOKIFOREX_RATES_URL = `${ABOKIFOREX_API_BASE_URL}/rates`;

/** Exactly ₦5 is added to the selected selling rate. */
export const FX_ADDITION_NGN = 5;

/** Accepted band for USD/NGN (same guardrails as the rest of the site). */
export const FX_MIN = 100;
export const FX_MAX = 20000;
/** A single move bigger than 15% is held back for a human to check. */
export const FX_MAX_JUMP = 0.15;
/** Two sources more than 1% apart are flagged as a significant disagreement. */
export const FX_DISCREPANCY_RATIO = 0.01;
/** Publication times this close count as the same time (Aboki Forex wins the tie). */
export const FX_TIE_MS = 60_000;

/** Poll AbokiRate every 5 seconds (public feed, no stated rate limit). */
export const ABOKIRATE_POLL_MS = 5_000;
/** AbokiRate is updated several times a day; older than 30 minutes is flagged outdated. */
export const ABOKIRATE_STALE_MS = 30 * 60 * 1000;
/**
 * Aboki Forex states hourly updates and 100 requests/day. One check every
 * 20 minutes uses at most 72 requests/day, leaving room for restarts and
 * manual refreshes.
 */
export const ABOKIFOREX_POLL_MS = 20 * 60 * 1000;
/** Aboki Forex publishes hourly; older than 3 hours is flagged outdated. */
export const ABOKIFOREX_STALE_MS = 3 * 60 * 60 * 1000;

export type ProviderQuote = {
  provider: ProviderId;
  sell: number;
  buy: number | null;
  publishedAt: string | null;
  retrievedAt: string;
  source: string;
};

export type ProviderFetchResult =
  | { ok: true; notModified: false; quote: ProviderQuote; etag?: string | null }
  | { ok: true; notModified: true; quote: null; etag?: string | null }
  | { ok: false; error: string; status?: number; retryAfterMs?: number | null };

export type ProviderState = {
  provider: ProviderId;
  /** Last verified quote (kept when a later fetch fails). */
  quote: ProviderQuote | null;
  lastSuccessAt: string | null;
  lastAttemptAt: string | null;
  lastError: string | null;
};

export type ProviderStatus = "active" | "unavailable" | "outdated";

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function round4(value: number): number {
  return Math.round((value + Number.EPSILON) * 10000) / 10000;
}

function toNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function isoOrNull(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? value : null;
}

export function isValidRate(rate: unknown): rate is number {
  const n = typeof rate === "number" ? rate : NaN;
  return Number.isFinite(n) && n >= FX_MIN && n <= FX_MAX;
}

/** Read USD/NGN parallel selling rate from the AbokiRate rate file. Never reads the CBN block. */
export function parseAbokiRate(
  json: any,
): { sell: number; buy: number | null; publishedAt: string | null; source: string } | null {
  const parallel = json?.USD?.parallel;
  const sell = toNumber(parallel?.sell);
  if (sell == null || !isValidRate(sell)) return null;
  const buyRaw = toNumber(parallel?.buy);
  const buy = buyRaw != null && isValidRate(buyRaw) ? buyRaw : null;
  const source =
    typeof parallel?.source === "string" && parallel.source.trim()
      ? parallel.source.trim()
      : "abokirate";
  return { sell, buy, publishedAt: isoOrNull(json?.fetched_at), source };
}

/** Read USD/NGN black-market selling rate from an Aboki Forex API response. */
export function parseAbokiForex(
  json: any,
): { sell: number; buy: number | null; publishedAt: string | null; source: string } | null {
  const usd = json?.rates?.USD ?? json?.USD ?? json?.usd?.USD;
  const sell = toNumber(usd?.sell);
  if (sell == null || !isValidRate(sell)) return null;
  const buyRaw = toNumber(usd?.buy);
  const buy = buyRaw != null && isValidRate(buyRaw) ? buyRaw : null;
  const publishedAt =
    isoOrNull(json?.timestamp) ?? isoOrNull(json?.updated_at) ?? isoOrNull(json?.created_at);
  const source =
    typeof json?.source === "string" && json.source.trim()
      ? json.source.trim()
      : "abokiforex.app";
  return { sell, buy, publishedAt, source };
}

/** Aura Boost USD/NGN rate = verified selling rate + ₦5. Never adds anything twice. */
export function auraRateFromSell(sell: number): number {
  return round2(sell + FX_ADDITION_NGN);
}

function retryAfterMs(value: string | null): number | null {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds > 0) return seconds * 1000;
  const at = Date.parse(value);
  if (Number.isFinite(at)) return Math.max(0, at - Date.now());
  return null;
}

async function fetchJson(
  url: string,
  options: { headers: Record<string, string>; timeoutMs: number },
  fetchImpl: typeof fetch,
): Promise<
  | { ok: true; status: number; json: any; etag: string | null; notModified: boolean }
  | { ok: false; error: string; status?: number; retryAfterMs?: number | null }
> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs);
  try {
    const res = await fetchImpl(url, {
      method: "GET",
      headers: options.headers,
      signal: controller.signal,
      cache: "no-store",
    });
    const etag = res.headers?.get?.("etag") ?? null;
    if (res.status === 304) return { ok: true, status: 304, json: null, etag, notModified: true };
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      const hint = text.replace(/\s+/g, " ").trim().slice(0, 180);
      return {
        ok: false,
        status: res.status,
        error: `HTTP ${res.status}${hint ? `: ${hint}` : ""}`,
        retryAfterMs: res.headers?.get ? retryAfterMs(res.headers.get("retry-after")) : null,
      };
    }
    let json: any;
    try {
      json = await res.json();
    } catch {
      return { ok: false, status: res.status, error: "Response was not valid JSON" };
    }
    return { ok: true, status: res.status, json, etag, notModified: false };
  } catch (e: any) {
    const timeout = e?.name === "AbortError" || e?.name === "TimeoutError";
    return {
      ok: false,
      error: timeout ? `timed out after ${options.timeoutMs / 1000}s` : String(e?.message ?? e),
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchAbokiRate(
  fetchImpl: typeof fetch = fetch,
  opts: { timeoutMs?: number; etag?: string | null } = {},
): Promise<ProviderFetchResult> {
  const timeoutMs = opts.timeoutMs ?? 8_000;
  const headers: Record<string, string> = { accept: "application/json" };
  if (opts.etag) headers["if-none-match"] = opts.etag;
  const res = await fetchJson(ABOKIRATE_API_URL, { headers, timeoutMs }, fetchImpl);
  if (!res.ok) return { ok: false, error: `AbokiRate: ${res.error}`, status: res.status, retryAfterMs: res.retryAfterMs };
  if (res.notModified) {
    return { ok: true, notModified: true, quote: null, etag: res.etag ?? opts.etag ?? null };
  }
  const parsed = parseAbokiRate(res.json);
  if (!parsed) {
    return { ok: false, error: "AbokiRate: published response has no valid USD/NGN parallel selling rate" };
  }
  return {
    ok: true,
    notModified: false,
    quote: {
      provider: "abokirate",
      sell: round2(parsed.sell),
      buy: parsed.buy != null ? round2(parsed.buy) : null,
      publishedAt: parsed.publishedAt,
      retrievedAt: new Date().toISOString(),
      source: `abokirate.app (parallel source: ${parsed.source})`,
    },
    etag: res.etag ?? null,
  };
}

export async function fetchAbokiForex(
  apiKey: string | null | undefined,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 8_000,
): Promise<ProviderFetchResult> {
  const key = String(apiKey ?? "").trim();
  if (!key) {
    return {
      ok: false,
      error:
        "ABOKIFOREX_API_KEY is not set. The official Aboki Forex API needs a paid subscription key (₦70,000/month, 100 requests/day). No subscription was purchased.",
    };
  }
  const res = await fetchJson(
    ABOKIFOREX_RATES_URL,
    { headers: { accept: "application/json", "X-API-Key": key }, timeoutMs },
    fetchImpl,
  );
  if (!res.ok) {
    const auth = res.status === 401 || res.status === 403 || res.status === 400;
    return {
      ok: false,
      status: res.status,
      error: `Aboki Forex API: ${auth ? "API key rejected. " : ""}${res.error}`,
      retryAfterMs: res.retryAfterMs ?? null,
    };
  }
  if (res.notModified) {
    return { ok: true, notModified: true, quote: null, etag: res.etag ?? null };
  }
  const parsed = parseAbokiForex(res.json);
  if (!parsed) {
    return { ok: false, error: "Aboki Forex API: response has no valid USD/NGN selling rate" };
  }
  return {
    ok: true,
    notModified: false,
    quote: {
      provider: "abokiforex",
      sell: round2(parsed.sell),
      buy: parsed.buy != null ? round2(parsed.buy) : null,
      publishedAt: parsed.publishedAt,
      retrievedAt: new Date().toISOString(),
      source: "abokiforex.app API",
    },
    etag: res.etag ?? null,
  };
}

export function emptyProviderState(provider: ProviderId): ProviderState {
  return {
    provider,
    quote: null,
    lastSuccessAt: null,
    lastAttemptAt: null,
    lastError: null,
  };
}

export function staleLimitFor(provider: ProviderId): number {
  return provider === "abokiforex" ? ABOKIFOREX_STALE_MS : ABOKIRATE_STALE_MS;
}

/** Active, unavailable or outdated, from the stored timestamps (never guessed). */
export function providerStatus(
  state: ProviderState,
  nowMs: number = Date.now(),
  staleMs: number = staleLimitFor(state.provider),
): { status: ProviderStatus; outdated: boolean } {
  if (!state.quote || !state.lastSuccessAt) return { status: "unavailable", outdated: false };
  const successMs = Date.parse(state.lastSuccessAt);
  if (!Number.isFinite(successMs)) return { status: "unavailable", outdated: false };
  const age = nowMs - successMs;
  const attemptMs = state.lastAttemptAt ? Date.parse(state.lastAttemptAt) : NaN;
  const failedAfterSuccess =
    Boolean(state.lastError) && Number.isFinite(attemptMs) && attemptMs > successMs;
  if (age > staleMs) return { status: "outdated", outdated: true };
  if (failedAfterSuccess) return { status: "unavailable", outdated: false };
  return { status: "active", outdated: false };
}

export type SelectionResult = {
  selectedProvider: ProviderId | null;
  selectedSell: number | null;
  selectedPublishedAt: string | null;
  candidateAuraRate: number | null;
  discrepancy: {
    flagged: boolean;
    differenceNgn: number;
    differenceRatio: number;
    message: string | null;
  };
  apply: boolean;
  reason: "ok" | "no_valid_rate" | "held_discrepancy" | "held_jump";
  message: string;
};

function publishedMs(state: ProviderState): number | null {
  const raw = state.quote?.publishedAt ?? state.quote?.retrievedAt ?? null;
  if (!raw) return null;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Pick the reference rate and the Aura Boost rate.
 *
 * Rules:
 *  - only valid selling rates from AbokiRate and/or Aboki Forex are used (never CBN),
 *  - with both available, the most recent publication wins; equal times -> Aboki Forex API,
 *  - a disagreement above 1% is flagged and the previous verified rate is kept,
 *  - a single move above 15% is held back,
 *  - an unavailable provider keeps its last verified quote and is reported as unavailable/outdated.
 */
export function selectAuraRate(input: {
  abokirate: ProviderState;
  abokiforex: ProviderState;
  previousAuraRate?: number | null;
  nowMs?: number;
}): SelectionResult {
  const states: ProviderState[] = [input.abokirate, input.abokiforex];
  const valid = states.filter(
    (s) => s.quote != null && isValidRate(s.quote.sell),
  );
  const previous =
    input.previousAuraRate != null && Number.isFinite(input.previousAuraRate) && input.previousAuraRate > 0
      ? input.previousAuraRate
      : null;

  if (valid.length === 0) {
    return {
      selectedProvider: null,
      selectedSell: null,
      selectedPublishedAt: null,
      candidateAuraRate: null,
      discrepancy: { flagged: false, differenceNgn: 0, differenceRatio: 0, message: null },
      apply: false,
      reason: "no_valid_rate",
      message: "No verified parallel-market rate is available yet. The last saved rate is kept.",
    };
  }

  let discrepancy: SelectionResult["discrepancy"] = {
    flagged: false,
    differenceNgn: 0,
    differenceRatio: 0,
    message: null,
  };
  if (valid.length === 2) {
    const a = valid.find((s) => s.provider === "abokirate")!;
    const b = valid.find((s) => s.provider === "abokiforex")!;
    const diff = Math.abs(a.quote!.sell - b.quote!.sell);
    const ratio = diff / Math.max(a.quote!.sell, b.quote!.sell);
    const flagged = ratio > FX_DISCREPANCY_RATIO;
    discrepancy = {
      flagged,
      differenceNgn: round2(diff),
      differenceRatio: ratio,
      message: flagged
        ? `AbokiRate (₦${a.quote!.sell}) and Aboki Forex (₦${b.quote!.sell}) differ by ₦${round2(diff)} (${(ratio * 100).toFixed(2)}%). Check the rate before trusting it.`
        : null,
    };
  }

  let selected: ProviderState;
  if (valid.length === 2) {
    const a = valid.find((s) => s.provider === "abokirate")!;
    const b = valid.find((s) => s.provider === "abokiforex")!;
    const ta = publishedMs(a);
    const tb = publishedMs(b);
    if (ta != null && tb != null) {
      if (Math.abs(ta - tb) <= FX_TIE_MS) selected = b; // equal publication time -> Aboki Forex API
      else selected = ta > tb ? a : b;
    } else if (tb != null) selected = b;
    else if (ta != null) selected = a;
    else selected = b;
  } else {
    selected = valid[0];
  }

  const sell = round2(selected.quote!.sell);
  const candidate = auraRateFromSell(sell);

  if (discrepancy.flagged && previous != null) {
    return {
      selectedProvider: selected.provider,
      selectedSell: sell,
      selectedPublishedAt: selected.quote!.publishedAt,
      candidateAuraRate: candidate,
      discrepancy,
      apply: false,
      reason: "held_discrepancy",
      message: `${discrepancy.message} The previous verified rate (₦${previous}) is kept until the sources agree.`,
    };
  }

  if (previous != null && Math.abs(candidate - previous) / previous > FX_MAX_JUMP) {
    const message = `New rate ₦${candidate} differs from the current ₦${previous} by more than ${Math.round(
      FX_MAX_JUMP * 100,
    )}%. Not applied; check the source before using it.`;
    return {
      selectedProvider: selected.provider,
      selectedSell: sell,
      selectedPublishedAt: selected.quote!.publishedAt,
      candidateAuraRate: candidate,
      discrepancy: { ...discrepancy, flagged: true, message },
      apply: false,
      reason: "held_jump",
      message,
    };
  }

  const label = PROVIDER_LABEL[selected.provider];
  return {
    selectedProvider: selected.provider,
    selectedSell: sell,
    selectedPublishedAt: selected.quote!.publishedAt,
    candidateAuraRate: candidate,
    discrepancy,
    apply: true,
    reason: "ok",
    message: `Aura Boost rate ₦${candidate.toFixed(2)} = ${label} selling rate ₦${sell.toFixed(2)} + ₦${FX_ADDITION_NGN}.`,
  };
}
