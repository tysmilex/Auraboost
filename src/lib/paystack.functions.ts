import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const PAYSTACK_BASE = "https://api.paystack.co";
const UNAVAILABLE = "Online card funding is temporarily unavailable. Your wallet balance and transaction history are unchanged. Contact support for funding help.";

/**
 * Whether online card funding can start. Paystack is intentionally inactive
 * until its production credentials and API access are restored. Only a boolean
 * is returned; no configuration value is exposed.
 */
export const getPaystackStatus = createServerFn({ method: "GET" }).handler(async () => {
  return { enabled: Boolean(String(process.env.PAYSTACK_SECRET_KEY ?? "").trim()) };
});

export const initPaystack = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { amount: number; callbackUrl: string }) => {
    if (!data || typeof data.amount !== "number" || data.amount < 100) {
      throw new Error("Minimum funding is ₦100");
    }
    if (!data.callbackUrl || !/^https?:\/\//.test(data.callbackUrl)) {
      throw new Error("Invalid callback URL");
    }
    const callback = new URL(data.callbackUrl);
    const allowedOrigins = new Set(["https://auraboost.online"]);
    if (process.env.NODE_ENV !== "production") {
      allowedOrigins.add("http://localhost:3000");
      allowedOrigins.add("http://127.0.0.1:3000");
    }
    if (!allowedOrigins.has(callback.origin) || callback.pathname !== "/wallet") {
      throw new Error("Invalid callback URL");
    }
    return data;
  })
  .handler(async ({ data, context }) => {
    const key = String(process.env.PAYSTACK_SECRET_KEY ?? "").trim();
    if (!key) throw new Error(UNAVAILABLE);

    const email = context.claims?.email as string | undefined;
    if (!email) throw new Error("User email missing");

    const res = await fetch(`${PAYSTACK_BASE}/transaction/initialize`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email,
        amount: Math.round(data.amount * 100),
        currency: "NGN",
        callback_url: data.callbackUrl,
        metadata: { user_id: context.userId, purpose: "wallet_funding" },
      }),
    });
    const json = (await res.json()) as {
      status: boolean;
      message: string;
      data?: { authorization_url: string; reference: string; access_code: string };
    };
    if (!res.ok || !json.status || !json.data) {
      throw new Error(json.message || "Failed to initialize Paystack transaction");
    }
    return {
      authorization_url: json.data.authorization_url,
      reference: json.data.reference,
    };
  });

export const verifyPaystack = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { reference: string }) => {
    if (!data?.reference) throw new Error("Reference required");
    return data;
  })
  .handler(async ({ data, context }) => {
    const key = String(process.env.PAYSTACK_SECRET_KEY ?? "").trim();
    if (!key) throw new Error(UNAVAILABLE);

    const res = await fetch(
      `${PAYSTACK_BASE}/transaction/verify/${encodeURIComponent(data.reference)}`,
      { headers: { Authorization: `Bearer ${key}` } },
    );
    const json = (await res.json()) as {
      status: boolean;
      message: string;
      data?: {
        status: string;
        amount: number;
        currency: string;
        reference: string;
        metadata?: { user_id?: string };
      };
    };
    if (!res.ok || !json.status || !json.data) {
      throw new Error(json.message || "Verification failed");
    }
    if (json.data.status !== "success") {
      return { credited: false, status: json.data.status };
    }
    if (String(json.data.currency ?? "NGN").toUpperCase() !== "NGN") {
      return { credited: false, status: "unsupported_currency" };
    }
    const amountNaira = json.data.amount / 100;
    const targetUserId = json.data.metadata?.user_id || context.userId;
    if (targetUserId !== context.userId) {
      throw new Error("Reference does not belong to this user");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("credit_wallet_paystack", {
      p_user_id: targetUserId,
      p_amount: amountNaira,
      p_reference: json.data.reference,
    });
    if (error) throw new Error(error.message);
    return { credited: true, amount: amountNaira, reference: json.data.reference };
  });
