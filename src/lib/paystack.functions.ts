import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  PAYSTACK_CURRENCY,
  PAYSTACK_MAX_NAIRA,
  PAYSTACK_MIN_NAIRA,
  cleanPaystackReference,
  mapGatewayStatus,
  paystackMode,
  validateFundingAmount,
} from "@/lib/paystack/paystack-rules";

const UNAVAILABLE =
  "Online wallet funding is not available right now. Your balance and transaction history are unchanged. Contact support for funding help.";

/**
 * Whether online wallet funding can start, and the public key the browser may
 * use. No secret value is returned.
 */
export const getPaystackStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { getPaystackConfig, getCallbackUrl } = await import("@/lib/paystack/paystack.server");
  const config = getPaystackConfig();
  return {
    enabled: config.enabled,
    mode: paystackMode(config.secretKey),
    publicKey: config.publicKey || null,
    webhookSigningSecretConfigured: Boolean(config.webhookSecret),
    callbackUrl: getCallbackUrl(),
    currency: PAYSTACK_CURRENCY,
    minAmount: PAYSTACK_MIN_NAIRA,
    maxAmount: PAYSTACK_MAX_NAIRA,
  };
});

/**
 * Start a wallet top-up. The payment row is saved before Paystack is called,
 * with the exact amount and the signed-in customer. The reference is created
 * on the server so a browser cannot choose or reuse it.
 */
export const initPaystack = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { amount: number | string }) => {
    const check = validateFundingAmount(data?.amount);
    if (!check.ok) throw new Error(check.error);
    return { amount: check.amount, amountKobo: check.amountKobo };
  })
  .handler(async ({ data, context }) => {
    const { getPaystackConfig, getCallbackUrl, initializePaystackTransaction } = await import(
      "@/lib/paystack/paystack.server"
    );
    const config = getPaystackConfig();
    if (!config.enabled) throw new Error(UNAVAILABLE);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;

    let email = typeof context.claims?.email === "string" ? context.claims.email : "";
    if (!email) {
      const { data: userData, error: userError } = await supabaseAdmin.auth.admin.getUserById(context.userId);
      if (userError) throw new Error("User email missing");
      email = userData.user?.email ?? "";
    }
    if (!email) throw new Error("User email missing");

    const reference = `ab_${crypto.randomUUID().replace(/-/g, "")}`;
    const { error: insertError } = await db.from("paystack_payments").insert({
      user_id: context.userId,
      reference,
      amount: data.amount,
      amount_kobo: data.amountKobo,
      currency: PAYSTACK_CURRENCY,
      customer_email: email,
      status: "initialized",
      metadata: { purpose: "wallet_funding" },
    });
    if (insertError) throw new Error("Could not start the payment. Please try again.");

    try {
      const initialized = await initializePaystackTransaction({
        email,
        amountKobo: data.amountKobo,
        reference,
        callbackUrl: getCallbackUrl(),
        metadata: { user_id: context.userId, purpose: "wallet_funding", reference },
        secretKey: config.secretKey,
      });

      await db
        .from("paystack_payments")
        .update({
          status: "pending",
          access_code: initialized.access_code || null,
          authorization_url: initialized.authorization_url,
          updated_at: new Date().toISOString(),
        })
        .eq("reference", reference);

      return {
        authorization_url: initialized.authorization_url,
        reference: initialized.reference,
        amount: data.amount,
      };
    } catch (error: any) {
      const message = String(error?.message ?? "Paystack initialization failed").slice(0, 300);
      await db
        .from("paystack_payments")
        .update({
          status: "failed",
          gateway_response: message,
          verified_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("reference", reference);
      console.error("[paystack] initialization failed:", message);
      throw new Error("Could not start Paystack payment. Please try again. No money was taken.");
    }
  });

/**
 * Confirm a payment with Paystack, then credit the signed-in customer's wallet
 * once. The browser redirect is never trusted: the amount, currency and status
 * come from Paystack and are checked again in the database.
 */
export const verifyPaystack = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { reference: string }) => {
    const reference = cleanPaystackReference(data?.reference);
    if (!reference) throw new Error("A valid payment reference is required.");
    return { reference };
  })
  .handler(async ({ data, context }) => {
    const { getPaystackConfig, settleVerifiedPaystackPayment, verifyPaystackTransaction } = await import(
      "@/lib/paystack/paystack.server"
    );
    const config = getPaystackConfig();
    if (!config.enabled) throw new Error(UNAVAILABLE);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;

    const { data: payment, error: paymentError } = await db
      .from("paystack_payments")
      .select("reference, amount, status, credited_at, paid_at, created_at")
      .eq("reference", data.reference)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (paymentError) throw new Error(paymentError.message);
    if (!payment) throw new Error("Payment not found for this account.");

    const fetchBalance = async () => {
      const { data: wallet } = await db.from("wallets").select("balance").eq("user_id", context.userId).maybeSingle();
      return Number(wallet?.balance ?? 0);
    };

    if (payment.status === "success" && payment.credited_at) {
      return {
        ok: true,
        credited: false,
        alreadyCredited: true,
        status: "success",
        amount: Number(payment.amount),
        reference: data.reference,
        paidAt: payment.paid_at ?? payment.created_at ?? null,
        balance: await fetchBalance(),
      };
    }

    let verified;
    try {
      verified = await verifyPaystackTransaction(data.reference, config.secretKey);
    } catch (error: any) {
      console.error("[paystack] verify failed:", String(error?.message ?? error));
      throw new Error("We could not confirm this payment with Paystack right now. Please refresh the wallet in a moment.");
    }

    const result = await settleVerifiedPaystackPayment(data.reference, verified);
    const [{ data: freshPayment }, balance] = await Promise.all([
      db
        .from("paystack_payments")
        .select("paid_at, created_at, status")
        .eq("reference", data.reference)
        .eq("user_id", context.userId)
        .maybeSingle(),
      fetchBalance(),
    ]);
    const status = String(result.status ?? mapGatewayStatus(verified.status));
    return {
      ok: Boolean(result.ok),
      credited: Boolean(result.credited),
      alreadyCredited: Boolean(result.already_credited),
      status,
      amount: Number(payment.amount),
      reference: data.reference,
      paidAt: freshPayment?.paid_at ?? verified.paid_at ?? freshPayment?.created_at ?? payment.created_at ?? null,
      code: result.code ?? null,
      balance,
    };
  });
