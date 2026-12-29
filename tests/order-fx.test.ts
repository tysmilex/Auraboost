import { test } from "node:test";
import assert from "node:assert/strict";
import { recordOrderFxSnapshot } from "@/lib/order-fx.server";

function fakeDb(costUsdPer1k: number) {
  const inserted: any[] = [];
  const db = {
    from(table: string) {
      return {
        select() {
          return {
            eq() {
              return this;
            },
            async maybeSingle() {
              if (table === "provider_services") return { data: { cost_per_1k: costUsdPer1k }, error: null };
              return { data: null, error: null };
            },
          };
        },
        async insert(row: any) {
          inserted.push({ table, row });
          return { error: null };
        },
      };
    },
  };
  return { db, inserted };
}

test("order snapshot locks the rate used, the USD price, the NGN price, cost and net profit", async () => {
  // Supplier cost $1 per 1,000. Aura rate ₦1,502.99, 20% markup -> $1.20 per 1,000.
  // 1,000 units cost: USD $1.20 -> NGN 1.20 * 1502.99 = 1803.588 -> 1803.59.
  // Supplier cost NGN = 1 * 1502.99 = 1502.99.
  const { db, inserted } = fakeDb(1);
  const order = {
    id: "order-1",
    created_at: "2026-12-28T22:00:00.000Z",
    quantity: 1000,
    price: 1803.59,
    provider_cost_ngn: 1502.99,
    provider_service_id_snapshot: "3345",
    provider: "n1panel",
  };
  const snap = await recordOrderFxSnapshot(db, order, "n1panel");
  assert.ok(snap);
  assert.equal(snap!.rate_used, 1502.99);
  assert.equal(snap!.sell_rate, 1497.99);
  assert.equal(snap!.usd_price, 1.2);
  assert.equal(snap!.usd_price_per_1k, 1.2);
  assert.equal(snap!.ngn_price, 1803.59);
  assert.equal(snap!.supplier_cost_ngn, 1502.99);
  assert.equal(snap!.paystack_fee_allocated, 27.05); // 1.5% of 1803.59
  assert.equal(snap!.gross_profit_ngn, 300.6);
  assert.equal(snap!.net_profit_ngn, 273.55); // 300.60 - 27.05

  const row = inserted.find((x) => x.table === "webhook_events")?.row;
  assert.equal(row.provider, "order-fx");
  assert.equal(row.reference, "order-1");
  assert.equal(row.event_type, "order_fx_snapshot");
  assert.equal(row.payload.rate_used, 1502.99);
});

test("the live rate read before charging wins over the rounded cost-derived rate", async () => {
  const { db, inserted } = fakeDb(1.248);
  const order = {
    id: "order-2",
    created_at: "2026-12-28T22:00:00.000Z",
    quantity: 10,
    price: 22.58,
    // provider_cost_ngn is stored to 2 decimals in the database
    provider_cost_ngn: 18.82,
    provider_service_id_snapshot: "3345",
    provider: "n1panel",
  };
  const snap = await recordOrderFxSnapshot(db, order, "n1panel", 1507.94);
  assert.ok(snap);
  assert.equal(snap!.rate_used, 1507.94);
  assert.equal(snap!.sell_rate, 1502.94);
  assert.equal(snap!.additional_ngn, 5);
  assert.equal(snap!.usd_price, 0.015);
  assert.equal(snap!.usd_price_per_1k, 1.4974);
  assert.equal(snap!.ngn_price, 22.58);
  assert.equal(inserted[0].row.payload.rate_used, 1507.94);
});
