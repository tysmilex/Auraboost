import { createHmac, timingSafeEqual } from "node:crypto";
import {
  PAYSTACK_WEBHOOK_TOLERANCE_SECONDS,
  PAYSTACK_CALLBACK_PATH,
  cleanPaystackReference,
  mapGatewayStatus,
} from "./paystack-rules.ts";

/**
 * Server-only Paystack helpers.
 *
 * PAYSTACK_SECRET_KEY is used for API calls and for the legacy
 * x-paystack-signature header. PAYSTACK_WEBHOOK_SECRET (whsec_...) is used
 * for the newer Paystack-Signature header when Paystack has issued one.
 */

const PAYSTACK_BASE = "https://api.paystack.co";
const REQUEST_TIMEOUT_MS = 15_000;

export type PaystackConfig = {
  secretKey: string;
  publicKey: string;
  webhookSecret: string;
  enabled: boolean;
};

export function getPaystackConfig(env: Record<string, string | undefined> = process.env): PaystackConfig {
  const secretKey = String(env.PAYSTACK_SECRET_KEY ?? "").trim();
  const publicKey = String(env.PAYSTACK_PUBLIC_KEY ?? "").trim();
  const webhookSecret = String(env.PAYSTACK_WEBHOOK_SECRET ?? "").trim();
  return { secretKey, publicKey, webhookSecret, enabled: Boolean(secretKey) };
}

export function getSiteUrl(env: Record<string, string | undefined> = process.env): string {
  const configured = String(env.PUBLIC_SITE_URL ?? "").trim();
  if (configured) return configured.replace(/\/+$/, "");
  if (env.NODE_ENV === "production") return "https://auraboost.online";
  return "http://localhost:3000";
}

export function getCallbackUrl(env: Record<string, string | undefined> = process.env): string {
  return `${getSiteUrl(env)}${PAYSTACK_CALLBACK_PATH}`;
}

function isHex128(value: string): boolean {
  return /^[0-9a-f]{128}$/.test(value);
}

function safeHexEqual(expected: Buffer, receivedHex: string): boolean {
  if (!isHex128(receivedHex)) return false;
  const received = Buffer.from(receivedHex, "hex");
  return received.length === expected.length && timingSafeEqual(expected, received);
}

/** Deprecated header: hex HMAC-SHA512 of the raw body keyed with the secret key. */
export function verifyLegacySignature(rawBody: string, signature: string, secretKey: string): boolean {
  if (!secretKey || !signature) return false;
  const expected = createHmac("sha512", secretKey).update(rawBody, "utf8").digest();
  return safeHexEqual(expected, signature.trim().toLowerCase());
}

/**
 * Newer header: Paystack-Signature: t=<unix>,v1=<key id>:<hex hmac>
 * HMAC-SHA512 is taken over "<t>.<raw body>" with the whole whsec_ secret.
 */
export function verifySigningSecretSignature(
  rawBody: string,
  header: string,
  secret: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): boolean {
  if (!secret || !header) return false;
  let t: number | null = null;
  const entries: string[] = [];
  for (const part of header.split(",")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    if (key === "t") {
      if (t !== null || !/^[0-9]+$/.test(value)) return false;
      t = Number(value);
    } else if (key === "v1") {
      const colon = value.indexOf(":");
      if (colon !== -1) entries.push(value.slice(colon + 1));
    }
  }
  if (t === null || entries.length === 0) return false;
  if (Math.abs(nowSeconds - t) > PAYSTACK_WEBHOOK_TOLERANCE_SECONDS) return false;
  const expected = createHmac("sha512", secret).update(`${t}.${rawBody}`, "utf8").digest();
  return entries.some((hex) => safeHexEqual(expected, hex));
}

export type WebhookSignatureCheck = {
  ok: boolean;
  method: "signing_secret" | "secret_key" | "none";
};

/** Accept a valid new-style or legacy Paystack signature. */
export function verifyPaystackWebhook(
  rawBody: string,
  headers: Headers,
  config: Pick<PaystackConfig, "secretKey" | "webhookSecret">,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): WebhookSignatureCheck {
  const newHeader = headers.get("paystack-signature") ?? "";
  if (newHeader && config.webhookSecret && verifySigningSecretSignature(rawBody, newHeader, config.webhookSecret, nowSeconds)) {
    return { ok: true, method: "signing_secret" };
  }
  const legacyHeader = headers.get("x-paystack-signature") ?? "";
  if (legacyHeader && config.secretKey && verifyLegacySignature(rawBody, legacyHeader, config.secretKey)) {
    return { ok: true, method: "secret_key" };
  }
  return { ok: false, method: "none" };
}

type PaystackApiResponse<T> = {
  status: boolean;
  message?: string;
  data?: T;
};

async function paystackFetch<T>(path: string, init: RequestInit, secretKey: string): Promise<PaystackApiResponse<T>> {
  let response: Response;
  try {
    response = await fetch(`${PAYSTACK_BASE}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error: any) {
    throw new Error(`Paystack request failed: ${error?.name === "TimeoutError" ? "timeout" : "network error"}`);
  }
  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new Error(`Paystack returned a non-JSON response (HTTP ${response.status})`);
  }
  const parsed = json as PaystackApiResponse<T>;
  if (!response.ok || !parsed || parsed.status !== true) {
    throw new Error(parsed?.message || `Paystack request failed (HTTP ${response.status})`);
  }
  if (!parsed.data) throw new Error(parsed.message || "Paystack returned no data");
  return parsed;
}

export type PaystackInitData = {
  authorization_url?: string;
  access_code?: string;
  reference?: string;
};

export async function initializePaystackTransaction(input: {
  email: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
  metadata: Record<string, unknown>;
  secretKey: string;
}): Promise<Required<Pick<PaystackInitData, "authorization_url" | "access_code" | "reference">>> {
  const json = await paystackFetch<PaystackInitData>(
    "/transaction/initialize",
    {
      method: "POST",
      body: JSON.stringify({
        email: input.email,
        amount: input.amountKobo,
        currency: "NGN",
        reference: input.reference,
        callback_url: input.callbackUrl,
        metadata: input.metadata,
      }),
    },
    input.secretKey,
  );
  const data = json.data!;
  if (!data.authorization_url || !data.reference) {
    throw new Error("Paystack did not return a checkout URL");
  }
  return {
    authorization_url: data.authorization_url,
    access_code: data.access_code ?? "",
    reference: data.reference,
  };
}

export type VerifiedPaystackTransaction = {
  status: string;
  reference: string;
  amount: number;
  currency: string;
  channel?: string | null;
  gateway_response?: string | null;
  paid_at?: string | null;
  metadata?: unknown;
};

export async function verifyPaystackTransaction(reference: string, secretKey: string): Promise<VerifiedPaystackTransaction> {
  const json = await paystackFetch<VerifiedPaystackTransaction>(
    `/transaction/verify/${encodeURIComponent(reference)}`,
    { method: "GET" },
    secretKey,
  );
  const data = json.data!;
  if (String(data.reference) !== reference) {
    throw new Error("Paystack returned a different reference");
  }
  return data;
}

export type SettleResult = {
  ok: boolean;
  credited?: boolean;
  already_credited?: boolean;
  status?: string;
  code?: string;
  amount?: number;
  user_id?: string;
  reference?: string;
  gateway_status?: string;
};

/** Record the Paystack-verified outcome through the database settlement function. */
export async function settleVerifiedPaystackPayment(
  reference: string,
  verified: VerifiedPaystackTransaction,
): Promise<SettleResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // Keep the Supabase client as `this`. An unbound rpc call loses `this.rest`
  // and throws "Cannot read properties of undefined (reading 'rest')".
  const rpc = (supabaseAdmin.rpc as any).bind(supabaseAdmin) as any;
  const metadata = verified.metadata && typeof verified.metadata === "object" ? verified.metadata : {};
  const { data, error } = await rpc("settle_paystack_payment", {
    p_reference: reference,
    p_gateway_status: String(verified.status ?? ""),
    p_gateway_amount_kobo: Number(verified.amount),
    p_currency: String(verified.currency ?? ""),
    p_channel: verified.channel ?? null,
    p_gateway_response: verified.gateway_response ?? null,
    p_paid_at: verified.paid_at ? new Date(verified.paid_at).toISOString() : null,
    p_metadata: metadata,
  });
  if (error) throw new Error(error.message);
  return (data ?? { ok: false, code: "empty_result" }) as SettleResult;
}

/**
 * Verify a reference directly with Paystack and settle it. This is used by
 * the callback and by the authenticated verification endpoint. It never trusts
 * the browser or the redirect.
 */
export async function verifyAndSettlePaystackReference(referenceInput: unknown): Promise<SettleResult> {
  const reference = cleanPaystackReference(referenceInput);
  if (!reference) return { ok: false, credited: false, code: "invalid_reference" };
  const config = getPaystackConfig();
  if (!config.enabled) return { ok: false, credited: false, code: "not_configured" };
  const verified = await verifyPaystackTransaction(reference, config.secretKey);
  return settleVerifiedPaystackPayment(reference, verified);
}

export async function verifyAndSettleForKnownPayment(referenceInput: unknown): Promise<SettleResult & { verifiedStatus?: string }> {
  const reference = cleanPaystackReference(referenceInput);
  if (!reference) return { ok: false, credited: false, code: "invalid_reference" };
  const config = getPaystackConfig();
  if (!config.enabled) return { ok: false, credited: false, code: "not_configured" };

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as any;
  const { data: payment, error } = await db
    .from("paystack_payments")
    .select("reference, status, credited_at")
    .eq("reference", reference)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!payment) return { ok: false, credited: false, code: "not_found", reference };
  if (payment.status === "success" && payment.credited_at) {
    return { ok: true, credited: false, already_credited: true, status: "success", reference };
  }

  const verified = await verifyPaystackTransaction(reference, config.secretKey);
  const result = await settleVerifiedPaystackPayment(reference, verified);
  return { ...result, verifiedStatus: mapGatewayStatus(verified.status) };
}
