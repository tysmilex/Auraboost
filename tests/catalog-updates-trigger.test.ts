import { test, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";

/**
 * Catalogue updates trigger test.
 *
 * This is a live database test. It runs when SUPABASE_URL and
 * SUPABASE_SERVICE_ROLE_KEY are present (from the environment or a local .env
 * file) and is skipped otherwise. It writes one throw-away provider service,
 * checks the catalog_updates rows the trigger creates, then deletes both the
 * updates and the service.
 */

if (!process.env.SUPABASE_URL && existsSync(".env")) {
  try {
    (process as any).loadEnvFile(".env");
  } catch {
    // Ignore a broken .env here; the skip check below reports the missing values.
  }
}

const SUPABASE_URL = String(process.env.SUPABASE_URL ?? "").replace(/\/$/, "");
const SERVICE_KEY = String(process.env.SUPABASE_SERVICE_ROLE_KEY ?? "");
const skip = !SUPABASE_URL || !SERVICE_KEY ? "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are not set" : false;

const PROVIDER = `test-trigger-${randomUUID().slice(0, 8)}`;
const SERVICE_ID = `trigger-${randomUUID()}`;

async function rest(path: string, init: RequestInit = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(init.headers ?? {}),
    },
  });
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(`${init.method ?? "GET"} ${path} failed: ${res.status} ${text}`);
  return body;
}

function serviceRow(extra: Record<string, unknown> = {}) {
  return {
    provider: PROVIDER,
    service_id: SERVICE_ID,
    name: "Trigger test service",
    category: "Test",
    platform: "Test",
    service_type: "Default",
    cost_per_1k: 1000,
    min_order: 10,
    max_order: 100000,
    is_published: false,
    availability: "available",
    ...extra,
  };
}

async function updates(kind?: string) {
  const filter = kind ? `&kind=eq.${kind}` : "";
  return rest(
    `catalog_updates?service_id=eq.${encodeURIComponent(SERVICE_ID)}&order=id.asc${filter}`,
  );
}

async function insertService(extra: Record<string, unknown> = {}) {
  const rows = await rest("provider_services", {
    method: "POST",
    body: JSON.stringify(serviceRow(extra)),
  });
  return rows[0];
}

async function updateService(patch: Record<string, unknown>) {
  return rest(
    `provider_services?provider=eq.${encodeURIComponent(PROVIDER)}&service_id=eq.${encodeURIComponent(SERVICE_ID)}`,
    { method: "PATCH", body: JSON.stringify(patch) },
  );
}

after(async () => {
  if (skip) return;
  try {
    await rest(`catalog_updates?service_id=eq.${encodeURIComponent(SERVICE_ID)}`, { method: "DELETE" });
  } catch {
    // Best-effort cleanup: the service delete below is still attempted.
  }
  try {
    await rest(
      `provider_services?provider=eq.${encodeURIComponent(PROVIDER)}&service_id=eq.${encodeURIComponent(SERVICE_ID)}`,
      { method: "DELETE" },
    );
  } catch {
    // Nothing else to clean up.
  }
});

test("catalog updates trigger records new, price, detail and removal events", { skip }, async () => {
  // 1. An unpublished service must not appear in the customer feed.
  await insertService();
  assert.deepEqual(await updates(), []);

  // 2. Edits to an unpublished service must not appear either.
  await updateService({ cost_per_1k: 1200, name: "Unpublished rename" });
  assert.deepEqual(await updates(), []);

  // 3. Publishing the service adds one new_service entry.
  await updateService({ is_published: true });
  const welcome = await updates("new_service");
  assert.equal(welcome.length, 1);
  assert.equal(welcome[0].provider, PROVIDER);
  assert.equal(welcome[0].service_name, "Unpublished rename");
  assert.equal(welcome[0].summary, "New service added to the catalogue");
  assert.deepEqual(await updates(), welcome.map((row: any) => row));

  // 4. A supplier price change adds one price_change entry with old and new cost.
  await updateService({ cost_per_1k: 1500 });
  const price = await updates("price_change");
  assert.equal(price.length, 1);
  assert.equal(price[0].summary, "Price updated");
  assert.equal(Number(price[0].details.old_cost), 1200);
  assert.equal(Number(price[0].details.new_cost), 1500);

  // 5. A name or limit change adds one service_update entry.
  await updateService({ name: "Renamed live service", min_order: 25 });
  const details = await updates("service_update");
  assert.equal(details.length, 1);
  assert.equal(details[0].service_name, "Renamed live service");
  assert.equal(details[0].summary, "Service details updated");
  assert.equal(Number(details[0].details.min_order), 25);

  // 6. Withdrawing the service adds one removed entry.
  await updateService({ availability: "unavailable" });
  const removed = await updates("removed");
  assert.equal(removed.length, 1);
  assert.equal(removed[0].summary, "Service removed from the catalogue");
  assert.equal(removed[0].details.availability, "unavailable");

  // 7. A second withdrawal with no other change must not add a duplicate removal.
  await updateService({ availability: "unavailable" });
  assert.equal((await updates("removed")).length, 1);

  // 8. No unexpected extra events were written for this service.
  assert.equal((await updates()).length, 4);
});

test("an unpublished update with no live change adds no catalogue update", { skip }, async () => {
  const otherId = `${SERVICE_ID}-quiet`;
  try {
    await rest("provider_services", {
      method: "POST",
      body: JSON.stringify({
        provider: PROVIDER,
        service_id: otherId,
        name: "Quiet service",
        cost_per_1k: 500,
        is_published: false,
        availability: "available",
      }),
    });
    await rest(
      `provider_services?provider=eq.${encodeURIComponent(PROVIDER)}&service_id=eq.${encodeURIComponent(otherId)}`,
      { method: "PATCH", body: JSON.stringify({ cost_per_1k: 700, min_order: 50 }) },
    );
    const rows = await rest(`catalog_updates?service_id=eq.${encodeURIComponent(otherId)}`);
    assert.deepEqual(rows, []);
  } finally {
    await rest(`catalog_updates?service_id=eq.${encodeURIComponent(otherId)}`, { method: "DELETE" });
    await rest(
      `provider_services?provider=eq.${encodeURIComponent(PROVIDER)}&service_id=eq.${encodeURIComponent(otherId)}`,
      { method: "DELETE" },
    );
  }
});
