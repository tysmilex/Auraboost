/**
 * Pure Paystack rules shared by the wallet page and tests.
 * No secrets, network calls or Node APIs live here.
 */

export const PAYSTACK_CURRENCY = "NGN";
export const PAYSTACK_MIN_NAIRA = 100;
export const PAYSTACK_MAX_NAIRA = 10_000_000;
export const PAYSTACK_WEBHOOK_TOLERANCE_SECONDS = 300;

export type FundingAmountResult =
  | { ok: true; amount: number; amountKobo: number }
  | { ok: false; error: string };

/** Check a wallet top-up amount and turn it into kobo for Paystack. */
export function validateFundingAmount(input: unknown): FundingAmountResult {
  const raw = typeof input === "string" ? input.trim() : input;
  const amount = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(amount)) return { ok: false, error: "Enter a valid amount." };
  const rounded = Math.round(amount * 100) / 100;
  if (rounded < PAYSTACK_MIN_NAIRA) {
    return { ok: false, error: `Minimum funding is ₦${PAYSTACK_MIN_NAIRA.toLocaleString()}.` };
  }
  if (rounded > PAYSTACK_MAX_NAIRA) {
    return { ok: false, error: `Maximum funding is ₦${PAYSTACK_MAX_NAIRA.toLocaleString()} per payment.` };
  }
  const amountKobo = Math.round(rounded * 100);
  if (amountKobo <= 0) return { ok: false, error: "Enter a valid amount." };
  return { ok: true, amount: rounded, amountKobo };
}

/** A Paystack reference we created, or one from a callback link. */
export function cleanPaystackReference(input: unknown): string {
  if (typeof input !== "string") return "";
  const value = input.trim();
  if (value.length < 3 || value.length > 100) return "";
  if (!/^[A-Za-z0-9._=-]+$/.test(value)) return "";
  return value;
}

export type GatewayState = "success" | "pending" | "failed" | "abandoned";

/** Map Paystack transaction statuses to a small set of wallet states. */
export function mapGatewayStatus(status: unknown): GatewayState {
  const value = String(status ?? "").trim().toLowerCase();
  if (value === "success") return "success";
  if (value === "failed" || value === "reversed") return "failed";
  if (value === "abandoned") return "abandoned";
  // ongoing, pending, processing, queued or unknown: still waiting.
  return "pending";
}

/** Clear payment status word for customer and admin screens. */
export function paystackPaymentStatusLabel(status: unknown): "Successful" | "Pending" | "Failed" {
  const value = String(status ?? "").trim().toLowerCase();
  if (value === "success") return "Successful";
  if (value === "failed" || value === "abandoned" || value === "reversed") return "Failed";
  return "Pending";
}

export function paystackMode(secretKey: string | undefined | null): "inactive" | "test" | "live" {
  const key = String(secretKey ?? "").trim();
  if (!key) return "inactive";
  return key.startsWith("sk_live_") ? "live" : "test";
}

export const PAYSTACK_CALLBACK_PATH = "/api/paystack/callback";
export const PAYSTACK_WEBHOOK_PATH = "/api/paystack/webhook";
