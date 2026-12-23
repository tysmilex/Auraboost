import { cleanPaystackReference, mapGatewayStatus } from "./paystack-rules";
import {
  getPaystackConfig,
  settleVerifiedPaystackPayment,
  verifyPaystackTransaction,
  verifyPaystackWebhook,
} from "./paystack.server";

const PROVIDER = "paystack";

async function logEvent(
  db: any,
  input: {
    reference?: string | null;
    eventType?: string | null;
    payload: unknown;
    status: string;
    error?: string | null;
  },
): Promise<void> {
  try {
    await db.from("webhook_events").insert({
      provider: PROVIDER,
      reference: input.reference ?? null,
      event_type: input.eventType ?? null,
      payload: input.payload && typeof input.payload === "object" ? input.payload : { received: input.payload ?? null },
      status: input.status,
      error: input.error ?? null,
    });
  } catch (error: any) {
    console.error("[paystack webhook] could not save webhook event:", String(error?.message ?? error));
  }
}

/**
 * Secure Paystack webhook.
 *
 * 1. Check the raw-body signature (new signing secret or legacy secret key).
 * 2. Only charge.success changes a wallet.
 * 3. Verify the transaction directly with Paystack before crediting.
 * 4. Settle through the database function that checks amount, currency and
 *    credits one reference only once.
 */
export async function handlePaystackWebhook(request: Request): Promise<Response> {
  const config = getPaystackConfig();
  if (!config.secretKey) {
    // Paystack needs the secret key to verify transactions and sign legacy webhooks.
    return new Response("Not configured", { status: 500 });
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return new Response("Bad request", { status: 400 });
  }

  const signatureCheck = verifyPaystackWebhook(raw, request.headers, config);
  if (!signatureCheck.ok) {
    return new Response("Invalid signature", { status: 401 });
  }

  let event: any;
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as any;

  const eventType = typeof event?.event === "string" ? event.event : "unknown";
  const reference = cleanPaystackReference(event?.data?.reference ?? "");

  if (!reference) {
    await logEvent(db, { eventType, payload: event, status: "failed", error: "Missing or invalid reference" });
    return new Response("ok", { status: 200 });
  }

  if (eventType !== "charge.success") {
    await logEvent(db, { reference, eventType, payload: event, status: "ignored" });
    return new Response("ok", { status: 200 });
  }

  const { data: payment, error: paymentError } = await db
    .from("paystack_payments")
    .select("user_id, reference, amount, amount_kobo, currency, status, credited_at")
    .eq("reference", reference)
    .maybeSingle();
  if (paymentError) {
    console.error("[paystack webhook] payment lookup failed:", paymentError.message);
    await logEvent(db, { reference, eventType, payload: event, status: "failed", error: "Payment lookup failed" });
    return new Response("Temporary error", { status: 500 });
  }
  if (!payment) {
    await logEvent(db, { reference, eventType, payload: event, status: "failed", error: "Unknown payment reference" });
    return new Response("ok", { status: 200 });
  }
  if (payment.status === "success" && payment.credited_at) {
    await logEvent(db, { reference, eventType, payload: event, status: "duplicate", error: "Already credited" });
    return new Response("ok", { status: 200 });
  }

  // Never trust the webhook payload alone. Ask Paystack for the transaction.
  let verified;
  try {
    verified = await verifyPaystackTransaction(reference, config.secretKey);
  } catch (error: any) {
    const message = String(error?.message ?? error);
    console.error("[paystack webhook] verify failed:", message);
    await logEvent(db, { reference, eventType, payload: event, status: "failed", error: `Verify failed: ${message}` });
    // Non-200 makes Paystack retry later, after a temporary outage ends.
    return new Response("Temporary error", { status: 500 });
  }

  if (String(verified.reference) !== reference) {
    await logEvent(db, { reference, eventType, payload: event, status: "failed", error: "Reference mismatch" });
    return new Response("ok", { status: 200 });
  }

  // A webhook claiming success but a failed verification must not credit.
  const verifiedState = mapGatewayStatus(verified.status);
  if (verifiedState !== "success") {
    await logEvent(db, {
      reference,
      eventType,
      payload: event,
      status: "failed",
      error: `Paystack verify returned ${verified.status}`,
    });
    try {
      await settleVerifiedPaystackPayment(reference, verified);
    } catch (error: any) {
      console.error("[paystack webhook] could not store failed status:", String(error?.message ?? error));
    }
    return new Response("ok", { status: 200 });
  }

  try {
    const result = await settleVerifiedPaystackPayment(reference, verified);
    if (!result.ok) {
      const message = result.code ?? "Settlement rejected";
      console.error("[paystack webhook] settlement rejected:", reference, message);
      await logEvent(db, { reference, eventType, payload: event, status: "failed", error: message });
      return new Response("ok", { status: 200 });
    }
    if (result.already_credited) {
      await logEvent(db, { reference, eventType, payload: event, status: "duplicate", error: "Already credited" });
    } else {
      await logEvent(db, { reference, eventType, payload: event, status: "ok" });
    }
    return new Response("ok", { status: 200 });
  } catch (error: any) {
    const message = String(error?.message ?? error);
    console.error("[paystack webhook] settlement failed:", reference, message);
    await logEvent(db, { reference, eventType, payload: event, status: "failed", error: `Settlement failed: ${message}` });
    return new Response("Temporary error", { status: 500 });
  }
}
