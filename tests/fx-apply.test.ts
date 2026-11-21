import { test } from "node:test";
import assert from "node:assert/strict";
import { applyDailyFxRate } from "@/lib/fx.server";

/** A tiny stand-in for the database that records what the code does. */
function fakeDb(providers: any[]) {
  const calls: any[] = [];
  const client = {
    from(table: string) {
      const q: any = { table, op: null, payload: null, filters: [] as any[] };
      const api: any = {
        select() {
          q.op = "select";
          return api;
        },
        update(p: any) {
          q.op = "update";
          q.payload = p;
          return api;
        },
        insert(p: any) {
          calls.push({ table, op: "insert", payload: p });
          return Promise.resolve({ error: null });
        },
        eq(c: string, v: any) {
          q.filters.push([c, v]);
          return api;
        },
        then(res: any, rej: any) {
          calls.push({ ...q });
          const out =
            q.table === "providers" && q.op === "select"
              ? { data: providers, error: null }
              : { error: null };
          return Promise.resolve(out).then(res, rej);
        },
      };
      return api;
    },
  };
  return { client, calls };
}
const rateFile = (ngn: number) => async () =>
  new Response(JSON.stringify({ date: "2026-11-02", usd: { ngn } }), { status: 200 });

test("good day: saves the new rate for dollar suppliers that are on automatic, and logs it", async () => {
  const { client, calls } = fakeDb([{ code: "n1panel", fx_rate_to_ngn: 1344.4702 }]);
  const r = await applyDailyFxRate({ client, fetchImpl: rateFile(1352.123456) as any });
  assert.equal(r.ok, true);
  assert.equal(r.applied, true);
  assert.equal(r.rate, 1352.1235);
  const upd = calls.find((c) => c.table === "providers" && c.op === "update");
  assert.equal(upd.payload.fx_rate_to_ngn, 1352.1235);
  assert.deepEqual(upd.filters, [
    ["fx_auto", true],
    ["currency", "USD"],
  ]); // only automatic, dollar-priced suppliers
  assert.ok(calls.find((c) => c.table === "app_settings" && c.op === "update"));
  const log = calls.find((c) => c.table === "webhook_events");
  assert.equal(log.payload.status, "ok");
  assert.equal(log.payload.provider, "fx-rate");
});

test("fetch fails: the old rate is kept (nothing is updated) and the failure is logged", async () => {
  const { client, calls } = fakeDb([{ code: "n1panel", fx_rate_to_ngn: 1344 }]);
  const r = await applyDailyFxRate({
    client,
    fetchImpl: (async () => {
      throw new Error("offline");
    }) as any,
  });
  assert.equal(r.ok, false);
  assert.equal(r.applied, false);
  assert.equal(calls.filter((c) => c.op === "update").length, 0);
  assert.equal(calls.find((c) => c.table === "webhook_events").payload.status, "failed");
});

test("a wild jump (+26%) is NOT applied and is logged for a human to check", async () => {
  const { client, calls } = fakeDb([{ code: "n1panel", fx_rate_to_ngn: 1344 }]);
  const r = await applyDailyFxRate({ client, fetchImpl: rateFile(1700) as any });
  assert.equal(r.applied, false);
  assert.match(r.message, /more than 15%/);
  assert.equal(calls.filter((c) => c.op === "update").length, 0);
  assert.equal(calls.find((c) => c.table === "webhook_events").payload.status, "failed");
});

test("no supplier on automatic: nothing is fetched or changed", async () => {
  const { client, calls } = fakeDb([]);
  let fetched = false;
  const r = await applyDailyFxRate({
    client,
    fetchImpl: (async () => {
      fetched = true;
      return new Response("{}");
    }) as any,
  });
  assert.equal(r.ok, true);
  assert.equal(r.applied, false);
  assert.equal(fetched, false);
  assert.equal(calls.filter((c) => c.op === "update" || c.op === "insert").length, 0);
});
