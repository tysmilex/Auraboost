/**
 * Fetching the dollar -> Naira market rate. No database and no secrets in here, so it is easy to test.
 *
 * Sources (both free, no key, updated once a day, same open dataset published on two networks):
 *   1. jsDelivr CDN    https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json
 *   2. Cloudflare mirror https://latest.currency-api.pages.dev/v1/currencies/usd.json
 * File format:  { "date": "2026-11-02", "usd": { "ngn": 1344.47, ... } }
 * This is the international mid-market rate. It is close to the official Naira rate and a little below
 * the street (parallel) rate.
 */
export const FX_MIN = 100; // Naira per dollar: anything below this is treated as a bad value
export const FX_MAX = 20000; // ...and anything above this
export const FX_MAX_DAILY_CHANGE = 0.15; // a jump bigger than 15% in one step is held back for a human to check

export type FxFetchResult =
  { ok: true; rate: number; source: string; date: string | null } | { ok: false; error: string };

const FILE = "v1/currencies/usd.json";
export const FX_SOURCES = [
  {
    name: "currency-api (jsDelivr)",
    url: `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/${FILE}`,
  },
  { name: "currency-api (Cloudflare)", url: `https://latest.currency-api.pages.dev/${FILE}` },
];

export function parseUsdNgn(json: any): { rate: number; date: string | null } | null {
  const rate = Number(json?.usd?.ngn);
  if (!Number.isFinite(rate) || rate < FX_MIN || rate > FX_MAX) return null;
  const date = typeof json?.date === "string" ? json.date : null;
  return { rate, date };
}

export async function fetchUsdNgn(
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 10_000,
): Promise<FxFetchResult> {
  const errors: string[] = [];
  for (const src of FX_SOURCES) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchImpl(src.url, {
        signal: controller.signal,
        headers: { accept: "application/json" },
      });
      if (!res.ok) {
        errors.push(`${src.name}: HTTP ${res.status}`);
        continue;
      }
      const parsed = parseUsdNgn(await res.json());
      if (!parsed) {
        errors.push(`${src.name}: no valid USD/NGN value`);
        continue;
      }
      return { ok: true, rate: parsed.rate, source: src.name, date: parsed.date };
    } catch (e: any) {
      errors.push(
        `${src.name}: ${e?.name === "AbortError" ? "timed out" : String(e?.message ?? e)}`,
      );
    } finally {
      clearTimeout(timer);
    }
  }
  return { ok: false, error: errors.join(" | ") || "no source answered" };
}

/** True when `next` is an acceptable step from `previous` (first-ever value is always acceptable). */
export function isPlausibleChange(previous: number | null | undefined, next: number): boolean {
  if (previous == null || !Number.isFinite(previous) || previous < FX_MIN) return true;
  return Math.abs(next - previous) / previous <= FX_MAX_DAILY_CHANGE;
}
