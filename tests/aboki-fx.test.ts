import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ABOKIFOREX_RATES_URL,
  ABOKIRATE_API_URL,
  FX_ADDITION_NGN,
  auraRateFromSell,
  emptyProviderState,
  fetchAbokiForex,
  fetchAbokiRate,
  parseAbokiForex,
  parseAbokiRate,
  providerStatus,
  selectAuraRate,
  type ProviderState,
} from "../src/lib/aboki-fx.ts";

const abokiRateJson = {
  USD: {
    parallel: { buy: 1493.24, sell: 1497.99, source: "abokiforex" },
    official: { buy: 1396.5, sell: 2000, source: "cbn_nfem" },
  },
  fetched_at: "2026-12-28T21:37:55.903Z",
};

const abokiForexJson = {
  timestamp: "2026-12-28T21:00:00.000Z",
  baseCurrency: "NGN",
  rateType: "black_market",
  source: "abokiforex.app",
  rates: { USD: { buy: 1495, sell: 1500 } },
};

function state(
  provider: "abokirate" | "abokiforex",
  sell: number | null,
  publishedAt: string | null,
  opts: { lastSuccessAt?: string | null; lastAttemptAt?: string | null; lastError?: string | null } = {},
): ProviderState {
  const s = emptyProviderState(provider);
  if (sell != null) {
    s.quote = {
      provider,
      sell,
      buy: sell - 4,
      publishedAt,
      retrievedAt: publishedAt ?? new Date().toISOString(),
      source: provider,
    };
    s.lastSuccessAt = opts.lastSuccessAt ?? publishedAt ?? new Date().toISOString();
  }
  s.lastAttemptAt = opts.lastAttemptAt ?? s.lastSuccessAt;
  s.lastError = opts.lastError ?? null;
  return s;
}

test("AbokiRate parser reads only the parallel selling rate and its timestamp", () => {
  assert.deepEqual(parseAbokiRate(abokiRateJson), {
    sell: 1497.99,
    buy: 1493.24,
    publishedAt: "2026-12-28T21:37:55.903Z",
    source: "abokiforex",
  });
});

test("AbokiRate parser never falls back to the CBN official block", () => {
  const cbnOnly = {
    USD: { parallel: null, official: { buy: 1396.5, sell: 1396.5, source: "cbn_nfem" } },
    fetched_at: "2026-12-28T21:37:55.903Z",
  };
  assert.equal(parseAbokiRate(cbnOnly), null);
  assert.equal(parseAbokiRate({}), null);
  assert.equal(parseAbokiRate({ USD: { parallel: { sell: 5 } } }), null);
  assert.equal(parseAbokiRate({ USD: { parallel: { sell: 99999999 } } }), null);
});

test("Aboki Forex parser reads buy/sell and timestamp from the documented shape", () => {
  assert.deepEqual(parseAbokiForex(abokiForexJson), {
    sell: 1500,
    buy: 1495,
    publishedAt: "2026-12-28T21:00:00.000Z",
    source: "abokiforex.app",
  });
  assert.equal(parseAbokiForex({ rates: { USD: { buy: 1 } } }), null);
});

test("Aura Boost adds exactly ₦5 to the selling rate and never adds it twice", () => {
  assert.equal(FX_ADDITION_NGN, 5);
  assert.equal(auraRateFromSell(1500), 1505);
  assert.equal(auraRateFromSell(1502), 1507);
  assert.equal(auraRateFromSell(1497.99), 1502.99);
  assert.equal(auraRateFromSell(auraRateFromSell(1500)), 1510);
});

test("fetchAbokiRate uses the real AbokiRate endpoint and handles 304", async () => {
  let seenUrl = "";
  let seenEtag = "";
  const fakeFetch = (async (url: any, init: any) => {
    seenUrl = String(url);
    seenEtag = init.headers["if-none-match"] ?? "";
    return new Response(JSON.stringify(abokiRateJson), {
      status: 200,
      headers: { etag: "W/abc", "content-type": "application/json" },
    });
  }) as unknown as typeof fetch;
  const r = await fetchAbokiRate(fakeFetch, { etag: null });
  assert.equal(seenUrl, ABOKIRATE_API_URL);
  assert.equal(r.ok, true);
  if (r.ok && !r.notModified) {
    assert.equal(r.quote.sell, 1497.99);
    assert.equal(r.etag, "W/abc");
  }

  const notMod = (async (_url: any, init: any) => {
    assert.equal(init.headers["if-none-match"], "W/abc");
    return new Response(null, { status: 304 });
  }) as unknown as typeof fetch;
  const r2 = await fetchAbokiRate(notMod, { etag: "W/abc" });
  assert.equal(r2.ok, true);
  if (r2.ok) assert.equal(r2.notModified, true);
  assert.equal(seenEtag, "");
});

test("fetchAbokiForex does not call the API without a key and keeps it in the header when set", async () => {
  let called = false;
  const noCall = (async () => {
    called = true;
    return new Response("{}");
  }) as unknown as typeof fetch;
  const missing = await fetchAbokiForex("", noCall);
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.match(missing.error, /ABOKIFOREX_API_KEY is not set/);
  assert.equal(called, false);

  let seenUrl = "";
  let seenKey = "";
  const withKey = (async (url: any, init: any) => {
    seenUrl = String(url);
    seenKey = init.headers["X-API-Key"];
    return new Response(JSON.stringify(abokiForexJson), { status: 200 });
  }) as unknown as typeof fetch;
  const ok = await fetchAbokiForex("secret-key", withKey);
  assert.equal(seenUrl, ABOKIFOREX_RATES_URL);
  assert.equal(seenKey, "secret-key");
  assert.equal(ok.ok, true);
  if (ok.ok && !ok.notModified) assert.equal(ok.quote.sell, 1500);
});

test("selects the most recent valid rate and uses Aboki Forex on matching times", () => {
  const same = selectAuraRate({
    abokirate: state("abokirate", 1500, "2026-12-28T20:00:00.000Z"),
    abokiforex: state("abokiforex", 1502, "2026-12-28T20:00:00.000Z"),
    previousAuraRate: 1490,
  });
  assert.equal(same.apply, true);
  assert.equal(same.selectedProvider, "abokiforex");
  assert.equal(same.selectedSell, 1502);
  assert.equal(same.candidateAuraRate, 1507);

  const rateNewer = selectAuraRate({
    abokirate: state("abokirate", 1500, "2026-12-28T21:00:00.000Z"),
    abokiforex: state("abokiforex", 1502, "2026-12-28T20:00:00.000Z"),
    previousAuraRate: 1490,
  });
  assert.equal(rateNewer.selectedProvider, "abokirate");
  assert.equal(rateNewer.candidateAuraRate, 1505);

  const forexNewer = selectAuraRate({
    abokirate: state("abokirate", 1500, "2026-12-28T20:00:00.000Z"),
    abokiforex: state("abokiforex", 1502, "2026-12-28T21:00:00.000Z"),
    previousAuraRate: 1490,
  });
  assert.equal(forexNewer.selectedProvider, "abokiforex");
  assert.equal(forexNewer.candidateAuraRate, 1507);
});

test("uses the single verified source when the other is unavailable and flags outdated data", () => {
  const only = selectAuraRate({
    abokirate: state("abokirate", 1497.99, "2026-12-28T21:37:55.903Z"),
    abokiforex: emptyProviderState("abokiforex"),
    previousAuraRate: 1344.47,
  });
  assert.equal(only.apply, true);
  assert.equal(only.selectedProvider, "abokirate");
  assert.equal(only.candidateAuraRate, 1502.99);

  const old = "2026-12-28T18:00:00.000Z";
  const outdated = providerStatus(
    state("abokirate", 1497.99, old, { lastSuccessAt: old }),
    Date.parse("2026-12-28T21:00:00.000Z"),
  );
  assert.equal(outdated.status, "outdated");
  assert.equal(outdated.outdated, true);

  const failed = providerStatus(
    state("abokirate", 1497.99, "2026-12-28T20:59:00.000Z", {
      lastSuccessAt: "2026-12-28T20:59:00.000Z",
      lastAttemptAt: "2026-12-28T21:00:00.000Z",
      lastError: "HTTP 503",
    }),
    Date.parse("2026-12-28T21:00:10.000Z"),
  );
  assert.equal(failed.status, "unavailable");
});

test("a significant disagreement is flagged and holds the previous verified rate", () => {
  const r = selectAuraRate({
    abokirate: state("abokirate", 1500, "2026-12-28T20:00:00.000Z"),
    abokiforex: state("abokiforex", 1550, "2026-12-28T21:00:00.000Z"),
    previousAuraRate: 1450,
  });
  assert.equal(r.discrepancy.flagged, true);
  assert.equal(r.discrepancy.differenceNgn, 50);
  assert.equal(r.apply, false);
  assert.equal(r.reason, "held_discrepancy");
  assert.match(r.message, /differ by ₦50/);
});

test("a wild jump above 15% is held back, not applied", () => {
  const r = selectAuraRate({
    abokirate: state("abokirate", 1800, "2026-12-28T21:00:00.000Z"),
    abokiforex: emptyProviderState("abokiforex"),
    previousAuraRate: 1344.47,
  });
  assert.equal(r.apply, false);
  assert.equal(r.reason, "held_jump");
  assert.match(r.message, /more than 15%/);
});

test("no valid source returns no rate and keeps the last saved value", () => {
  const r = selectAuraRate({
    abokirate: emptyProviderState("abokirate"),
    abokiforex: emptyProviderState("abokiforex"),
    previousAuraRate: 1502.99,
  });
  assert.equal(r.apply, false);
  assert.equal(r.reason, "no_valid_rate");
  assert.equal(r.candidateAuraRate, null);
});
