import { test, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { settleVerifiedPaystackPayment } from "../src/lib/paystack/paystack.server.ts";

/**
 * Paystack settlement database test.
 *
 * This is a live database test. It runs when SUPABASE_URL and
 * SUPABASE_SERVICE_ROLE_KEY are present (from the environment or a local .env
 * file) and is skipped otherwise. It creates one throw-away auth user, wallet,
 * payment rows and settlement calls, checks one-time crediting and failure
 * handling, then removes every row it created.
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

const runId = randomUUID().slice(0, 8);
const email = `paystack-settle-test-${runId}@example.com`;
let userId = "";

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

async function createUser() {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
    method: "POST",
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password: `Px-${randomUUID()}-Aa1!`, email_confirm: true }),
  });
  const body = await res.json();
  if (!res.ok || !body?.id) throw new Error(`create test user failed: ${res.status} ${JSON.stringify(body)}`);
  userId = body.id;
}

async function createPayment(reference: string, amount = 2500) {
  const rows = await rest("paystack_payments", {
    method: "POST",
    body: JSON.stringify({
      user_id: userId,
      reference,
      amount,
      amount_kobo: Math.round(amount * 100),
      currency: "NGN",
      customer_email: email,
      status: "pending",
      metadata: { purpose: "wallet_funding" },
    }),
  });
  return rows[0];
}

async function settle(reference: string, status: string, amountKobo: number, currency = "NGN") {
  return rest("rpc/settle_paystack_payment", {
    method: "POST",
    body: JSON.stringify({
      p_reference: reference,
      p_gateway_status: status,
      p_gateway_amount_kobo: amountKobo,
      p_currency: currency,
      p_channel: "card",
      p_gateway_response: status === "success" ? "Successful" : "Declined",
      p_paid_at: status === "success" ? new Date().toISOString() : null,
      p_metadata: {},
    }),
  });
}

async function balance(): Promise<number> {
  const rows = await rest(`wallets?user_id=eq.${userId}&select=balance`);
  return Number(rows?.[0]?.balance ?? 0);
}

after(async () => {
  if (skip) return;
  try {
    if (userId) {
      await rest(`transactions?user_id=eq.${userId}`, { method: "DELETE" }).catch(() => {});
      await rest(`paystack_payments?user_id=eq.${userId}`, { method: "DELETE" }).catch(() => {});
      await rest(`funding_requests?user_id=eq.${userId}`, { method: "DELETE" }).catch(() => {});
      await rest(`wallets?user_id=eq.${userId}`, { method: "DELETE" }).catch(() => {});
      await rest(`user_roles?user_id=eq.${userId}`, { method: "DELETE" }).catch(() => {});
      await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${userId}`, {
        method: "DELETE",
        headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
      }).catch(() => {});
    }
  } catch {
    // Best-effort cleanup only.
  }
});

test("a successful Paystack payment credits the wallet once", { skip }, async () => {
  await createUser();
  assert.equal(await balance(), 0);

  const reference = `test_ab_${runId}_ok`;
  await createPayment(reference, 2500);

  const first = await settle(reference, "success", 250000);
  assert.equal(first.ok, true);
  assert.equal(first.credited, true);
  assert.equal(first.already_credited, false);
  assert.equal(Number(first.amount), 2500);
  assert.equal(first.user_id, userId);
  assert.equal(await balance(), 2500);

  // A webhook retry or a second callback must not credit again.
  const second = await settle(reference, "success", 250000);
  assert.equal(second.ok, true);
  assert.equal(second.credited, false);
  assert.equal(second.already_credited, true);
  assert.equal(await balance(), 2500);

  const payments = await rest(`paystack_payments?reference=eq.${reference}`);
  assert.equal(payments.length, 1);
  assert.equal(payments[0].status, "success");
  assert.ok(payments[0].credited_at);
  assert.ok(payments[0].funding_request_id);

  const fundings = await rest(`funding_requests?reference=eq.${reference}`);
  assert.equal(fundings.length, 1);
  assert.equal(fundings[0].status, "approved");
  assert.equal(Number(fundings[0].amount), 2500);

  const txns = await rest(`transactions?user_id=eq.${userId}&select=*`);
  assert.equal(txns.length, 1);
  assert.equal(txns[0].type, "credit");
  assert.equal(Number(txns[0].amount), 2500);
  assert.match(txns[0].description, /Paystack/);
});

test("the server settlement helper binds the Supabase RPC and credits once", { skip }, async () => {
  if (!userId) await createUser();
  const before = await balance();
  const reference = `test_ab_${runId}_helper`;
  await createPayment(reference, 100);

  const verified = {
    status: "success",
    reference,
    amount: 10000,
    currency: "NGN",
    channel: "bank_transfer",
    gateway_response: "Approved",
    paid_at: new Date().toISOString(),
    metadata: { purpose: "wallet_funding" },
  };
  const first = await settleVerifiedPaystackPayment(reference, verified);
  assert.equal(first.ok, true);
  assert.equal(first.credited, true);
  assert.equal(first.already_credited, false);
  assert.equal(Number(first.amount), 100);
  assert.equal(first.user_id, userId);
  assert.equal(await balance(), before + 100);

  // A callback refresh or webhook retry must not credit the same payment again.
  const second = await settleVerifiedPaystackPayment(reference, verified);
  assert.equal(second.ok, true);
  assert.equal(second.credited, false);
  assert.equal(second.already_credited, true);
  assert.equal(await balance(), before + 100);

  const payments = await rest(`paystack_payments?reference=eq.${reference}`);
  assert.equal(payments[0].status, "success");
  assert.ok(payments[0].credited_at);
  assert.ok(payments[0].paid_at);
});

test("an amount mismatch is rejected and does not credit", { skip }, async () => {
  if (!userId) await createUser();
  const before = await balance();
  const reference = `test_ab_${runId}_low`;
  await createPayment(reference, 3000);

  const result = await settle(reference, "success", 100000);
  assert.equal(result.ok, false);
  assert.equal(result.credited, false);
  assert.equal(result.code, "amount_mismatch");
  assert.equal(await balance(), before);

  const payments = await rest(`paystack_payments?reference=eq.${reference}`);
  assert.equal(payments[0].status, "failed");
  const fundings = await rest(`funding_requests?reference=eq.${reference}`);
  assert.equal(fundings.length, 0);
});

test("a currency mismatch is rejected and does not credit", { skip }, async () => {
  if (!userId) await createUser();
  const before = await balance();
  const reference = `test_ab_${runId}_usd`;
  await createPayment(reference, 1500);

  const result = await settle(reference, "success", 150000, "USD");
  assert.equal(result.ok, false);
  assert.equal(result.credited, false);
  assert.equal(result.code, "currency_mismatch");
  assert.equal(await balance(), before);

  const payments = await rest(`paystack_payments?reference=eq.${reference}`);
  assert.equal(payments[0].status, "failed");
});

test("failed and pending Paystack statuses do not credit", { skip }, async () => {
  if (!userId) await createUser();
  const before = await balance();

  const failedRef = `test_ab_${runId}_failed`;
  await createPayment(failedRef, 1200);
  const failedResult = await settle(failedRef, "failed", 120000);
  assert.equal(failedResult.credited, false);
  assert.equal(failedResult.status, "failed");
  assert.equal(await balance(), before);

  const pendingRef = `test_ab_${runId}_pending`;
  await createPayment(pendingRef, 800);
  const pendingResult = await settle(pendingRef, "ongoing", 80000);
  assert.equal(pendingResult.credited, false);
  assert.equal(pendingResult.status, "pending");
  assert.equal(await balance(), before);

  const pendingPayments = await rest(`paystack_payments?reference=eq.${pendingRef}`);
  assert.equal(pendingPayments[0].status, "pending");

  // The same pending payment can still be credited when Paystack later confirms it.
  const okResult = await settle(pendingRef, "success", 80000);
  assert.equal(okResult.credited, true);
  assert.equal(await balance(), before + 800);
});

test("an unknown reference is rejected", { skip }, async () => {
  const result = await settle(`test_ab_${runId}_unknown`, "success", 100000);
  assert.equal(result.ok, false);
  assert.equal(result.credited, false);
  assert.equal(result.code, "not_found");
});
