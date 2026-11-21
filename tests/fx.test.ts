import { test } from "node:test";
import assert from "node:assert/strict";
import { fetchUsdNgn, parseUsdNgn, isPlausibleChange, FX_SOURCES } from "../src/lib/fx-sources.ts";

const ok = (body: unknown) => async () => new Response(JSON.stringify(body), { status: 200 });
const sample = { date: "2026-11-02", usd: { ngn: 1344.47015803, eur: 0.894 } };

test("reads the real file format", () => {
  assert.deepEqual(parseUsdNgn(sample), { rate: 1344.47015803, date: "2026-11-02" });
});
test("rejects missing, zero, silly and non-number values", () => {
  for (const bad of [
    {},
    { usd: {} },
    { usd: { ngn: 0 } },
    { usd: { ngn: 5 } },
    { usd: { ngn: 99999999 } },
    { usd: { ngn: "abc" } },
    null,
  ]) {
    assert.equal(parseUsdNgn(bad as any), null);
  }
});
test("first source works", async () => {
  const r = await fetchUsdNgn(ok(sample) as any);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.source, FX_SOURCES[0].name);
    assert.equal(r.rate, 1344.47015803);
  }
});
test("falls back to the second source when the first is down", async () => {
  let n = 0;
  const f = async () =>
    n++ === 0
      ? new Response("boom", { status: 503 })
      : new Response(JSON.stringify(sample), { status: 200 });
  const r = await fetchUsdNgn(f as any);
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.source, FX_SOURCES[1].name);
});
test("falls back when the first source returns nonsense", async () => {
  let n = 0;
  const f = async () =>
    new Response(JSON.stringify(n++ === 0 ? { usd: { ngn: 3 } } : sample), { status: 200 });
  const r = await fetchUsdNgn(f as any);
  assert.equal(r.ok, true);
});
test("both sources down -> clear failure, no rate", async () => {
  const r = await fetchUsdNgn((async () => {
    throw new Error("network down");
  }) as any);
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.error, /network down/);
});
test("a source that hangs is cut off by the timeout", async () => {
  const hang = (_u: any, init: any) =>
    new Promise((_res, rej) =>
      init.signal.addEventListener("abort", () =>
        rej(Object.assign(new Error("aborted"), { name: "AbortError" })),
      ),
    );
  const r = await fetchUsdNgn(hang as any, 40);
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.error, /timed out/);
});
test("a normal daily move is accepted; a wild jump is held back", () => {
  assert.equal(isPlausibleChange(1344, 1352), true);
  assert.equal(isPlausibleChange(1344, 1500), true); // +11.6%
  assert.equal(isPlausibleChange(1344, 1700), false); // +26%
  assert.equal(isPlausibleChange(1344, 900), false); // -33%
  assert.equal(isPlausibleChange(null, 1344), true); // first ever value
  assert.equal(isPlausibleChange(1, 1344), true); // the untouched starting value of 1
});
