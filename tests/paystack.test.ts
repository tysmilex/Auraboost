import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  cleanPaystackReference,
  mapGatewayStatus,
  paystackMode,
  paystackPaymentStatusLabel,
  validateFundingAmount,
} from "../src/lib/paystack/paystack-rules.ts";
import {
  verifyLegacySignature,
  verifyPaystackWebhook,
  verifySigningSecretSignature,
} from "../src/lib/paystack/paystack.server.ts";

const SECRET_KEY = "sk_test_example_secret_key_for_tests_only";
const SIGNING_SECRET = "whsec_example_signing_secret_for_tests_only";

function legacySignature(body: string, key = SECRET_KEY) {
  return createHmac("sha512", key).update(body).digest("hex");
}

function signingSecretHeader(body: string, t: number, key = SIGNING_SECRET, kid = "whk_test1234") {
  const sig = createHmac("sha512", key).update(`${t}.${body}`).digest("hex");
  return `t=${t},v1=${kid}:${sig}`;
}

test("funding amount validates Naira limits and converts to kobo", () => {
  assert.deepEqual(validateFundingAmount(1000), { ok: true, amount: 1000, amountKobo: 100000 });
  assert.deepEqual(validateFundingAmount("2500.5"), { ok: true, amount: 2500.5, amountKobo: 250050 });
  assert.equal(validateFundingAmount(99).ok, false);
  assert.equal(validateFundingAmount(0).ok, false);
  assert.equal(validateFundingAmount(-500).ok, false);
  assert.equal(validateFundingAmount("abc").ok, false);
  assert.equal(validateFundingAmount(Number.NaN).ok, false);
  assert.equal(validateFundingAmount(10_000_001).ok, false);
});

test("payment references are limited to safe characters", () => {
  assert.equal(cleanPaystackReference("  ab_1234-xyz.5 "), "ab_1234-xyz.5");
  assert.equal(cleanPaystackReference("ab/../../etc"), "");
  assert.equal(cleanPaystackReference("ab<script>"), "");
  assert.equal(cleanPaystackReference("a"), "");
  assert.equal(cleanPaystackReference(null), "");
});

test("gateway status mapping keeps pending states pending and failures failed", () => {
  assert.equal(mapGatewayStatus("success"), "success");
  assert.equal(mapGatewayStatus("SUCCESS"), "success");
  assert.equal(mapGatewayStatus("failed"), "failed");
  assert.equal(mapGatewayStatus("reversed"), "failed");
  assert.equal(mapGatewayStatus("abandoned"), "abandoned");
  assert.equal(mapGatewayStatus("ongoing"), "pending");
  assert.equal(mapGatewayStatus("pending"), "pending");
  assert.equal(mapGatewayStatus("processing"), "pending");
  assert.equal(mapGatewayStatus(""), "pending");
});

test("payment status labels are Successful, Pending or Failed", () => {
  assert.equal(paystackPaymentStatusLabel("success"), "Successful");
  assert.equal(paystackPaymentStatusLabel("pending"), "Pending");
  assert.equal(paystackPaymentStatusLabel("initialized"), "Pending");
  assert.equal(paystackPaymentStatusLabel("failed"), "Failed");
  assert.equal(paystackPaymentStatusLabel("abandoned"), "Failed");
  assert.equal(paystackPaymentStatusLabel("reversed"), "Failed");
});

test("key mode reports inactive, test or live without exposing the key", () => {
  assert.equal(paystackMode(undefined), "inactive");
  assert.equal(paystackMode("  "), "inactive");
  assert.equal(paystackMode("sk_test_123"), "test");
  assert.equal(paystackMode("sk_live_123"), "live");
});

test("legacy x-paystack-signature accepts only a matching HMAC-SHA512 of the raw body", () => {
  const body = JSON.stringify({ event: "charge.success", data: { reference: "ab_1", amount: 100000 } });
  const good = legacySignature(body);
  assert.equal(verifyLegacySignature(body, good, SECRET_KEY), true);
  assert.equal(verifyLegacySignature(body, good.toUpperCase(), SECRET_KEY), true);
  assert.equal(verifyLegacySignature(body + " ", good, SECRET_KEY), false);
  assert.equal(verifyLegacySignature(body, legacySignature(body, "wrong-key"), SECRET_KEY), false);
  assert.equal(verifyLegacySignature(body, "", SECRET_KEY), false);
  assert.equal(verifyLegacySignature(body, "not-hex", SECRET_KEY), false);
});

test("Paystack-Signature signing secret checks timestamp, key and every v1 value", () => {
  const body = JSON.stringify({ event: "charge.success", data: { reference: "ab_2" } });
  const now = 1_800_000_000;
  const header = signingSecretHeader(body, now);
  assert.equal(verifySigningSecretSignature(body, header, SIGNING_SECRET, now), true);
  // A small clock difference is allowed.
  assert.equal(verifySigningSecretSignature(body, header, SIGNING_SECRET, now + 299), true);
  // More than 300 seconds is a replay and must be rejected.
  assert.equal(verifySigningSecretSignature(body, header, SIGNING_SECRET, now + 301), false);
  assert.equal(verifySigningSecretSignature(body, header, SIGNING_SECRET, now - 301), false);
  // Wrong secret or changed body fails.
  assert.equal(verifySigningSecretSignature(body, header, "whsec_wrong", now), false);
  assert.equal(verifySigningSecretSignature(`${body} `, header, SIGNING_SECRET, now), false);
  // The secret key alone is not the signing secret.
  assert.equal(verifySigningSecretSignature(body, header, SECRET_KEY, now), false);
  // Rotation: one good and one bad v1 is accepted; all bad is rejected.
  const goodHex = createHmac("sha512", SIGNING_SECRET).update(`${now}.${body}`).digest("hex");
  const badHex = "0".repeat(128);
  assert.equal(
    verifySigningSecretSignature(body, `t=${now},v1=whk_old:${badHex},v1=whk_new:${goodHex}`, SIGNING_SECRET, now),
    true,
  );
  assert.equal(verifySigningSecretSignature(body, `t=${now},v1=whk_old:${badHex}`, SIGNING_SECRET, now), false);
});

test("webhook verifier prefers the signing secret and falls back to the secret key", () => {
  const body = JSON.stringify({ event: "charge.success", data: { reference: "ab_3" } });
  const now = 1_800_000_000;
  const config = { secretKey: SECRET_KEY, webhookSecret: SIGNING_SECRET };

  const newHeaders = new Headers({ "paystack-signature": signingSecretHeader(body, now) });
  assert.deepEqual(verifyPaystackWebhook(body, newHeaders, config, now), { ok: true, method: "signing_secret" });

  const legacyHeaders = new Headers({ "x-paystack-signature": legacySignature(body) });
  assert.deepEqual(verifyPaystackWebhook(body, legacyHeaders, config, now), { ok: true, method: "secret_key" });

  const bothHeaders = new Headers({
    "paystack-signature": signingSecretHeader(body, now),
    "x-paystack-signature": legacySignature(body),
  });
  assert.equal(verifyPaystackWebhook(body, bothHeaders, config, now).ok, true);

  const badHeaders = new Headers({
    "paystack-signature": signingSecretHeader(body, now, "whsec_wrong"),
    "x-paystack-signature": "0".repeat(128),
  });
  assert.deepEqual(verifyPaystackWebhook(body, badHeaders, config, now), { ok: false, method: "none" });

  assert.deepEqual(verifyPaystackWebhook(body, new Headers(), config, now), { ok: false, method: "none" });

  // With only the secret key set, the new header cannot be checked but the old header can.
  const noSigningSecret = { secretKey: SECRET_KEY, webhookSecret: "" };
  assert.equal(verifyPaystackWebhook(body, newHeaders, noSigningSecret, now).ok, false);
  assert.equal(verifyPaystackWebhook(body, legacyHeaders, noSigningSecret, now).ok, true);
});
