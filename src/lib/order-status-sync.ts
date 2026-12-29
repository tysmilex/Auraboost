/**
 * Pure mapping from supplier order status to AuraBoost's internal order status.
 *
 * Used by the background sync, admin resync and customer cancellation check.
 * Kept separate from the server function so the rules can be tested directly.
 */

export type StatusSyncOrder = {
  status?: string | null;
  price?: number | string | null;
  quantity?: number | string | null;
  refunded_amount?: number | string | null;
  provider_status?: string | null;
};

export type StatusSyncResponse = {
  status?: unknown;
  remains?: unknown;
  start_count?: unknown;
  [key: string]: unknown;
};

export type StatusSyncPlan = {
  providerStatus: string;
  normalizedProviderStatus: string;
  localStatus: string;
  localStatusChanged: boolean;
  terminalProtected: boolean;
  remaining: number | null;
  startCount: number | null;
  refundAmount: number;
  refundReason: string;
  customerMessage?: string | null;
  cancelledOrFailed: boolean;
};

const TERMINAL = new Set(["completed", "partial", "cancelled", "failed", "refunded"]);

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function num(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function normalizeProviderStatus(value: unknown): string {
  return String(value ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
}

export function normalizeLocalStatus(value: unknown): string {
  const text = normalizeProviderStatus(value);
  if (text === "canceled") return "cancelled";
  if (text === "complete") return "completed";
  if (text === "in_progress" || text === "inprogress") return "processing";
  return text;
}

export function mapSupplierStatus(value: unknown): "pending" | "processing" | "completed" | "partial" | "cancelled" | "failed" | null {
  const normalized = normalizeProviderStatus(value);
  switch (normalized) {
    case "pending":
      return "pending";
    case "in_progress":
    case "inprogress":
    case "processing":
    case "active":
    case "running":
    case "started":
      return "processing";
    case "completed":
    case "complete":
      return "completed";
    case "partial":
    case "partially_completed":
      return "partial";
    case "canceled":
    case "cancelled":
      return "cancelled";
    case "fail":
    case "failed":
      return "failed";
    default:
      return null;
  }
}

export function planStatusSync(order: StatusSyncOrder, res: StatusSyncResponse): StatusSyncPlan {
  const rawProviderStatus = String(res?.status ?? "").trim();
  const normalized = normalizeProviderStatus(rawProviderStatus);
  const mapped = mapSupplierStatus(rawProviderStatus);
  const remaining = num(res?.remains);
  const startCount = num(res?.start_count);
  const current = normalizeLocalStatus(order?.status);
  const alreadyTerminal = TERMINAL.has(current);
  const cancelRequested = /cancel\s*request(ed)?/i.test(String(order?.provider_status ?? ""));

  // Keep the "cancel requested" marker while the supplier still reports an open
  // status, so the order page keeps checking and the customer cannot ask twice.
  const keepCancelMarker = cancelRequested && (normalized === "pending" || mapped === "processing");
  const providerStatus = keepCancelMarker ? "Cancel requested" : rawProviderStatus;

  const base: StatusSyncPlan = {
    providerStatus,
    normalizedProviderStatus: normalized,
    localStatus: current || "pending",
    localStatusChanged: false,
    terminalProtected: false,
    remaining,
    startCount,
    refundAmount: 0,
    refundReason: "",
    cancelledOrFailed: false,
  };

  if (!mapped) return base;

  // Once an order is settled (completed, partial, cancelled, failed or refunded),
  // a stale supplier reply must not move it back into an open state or trigger a
  // second payout. Provider fields can still update; financial status stays put.
  if (alreadyTerminal) {
    return { ...base, terminalProtected: true };
  }

  const price = Math.max(0, num(order?.price) ?? 0);
  const quantity = Math.max(0, num(order?.quantity) ?? 0);

  switch (mapped) {
    case "pending":
      return { ...base, localStatus: "pending", localStatusChanged: current !== "pending" };
    case "processing":
      return { ...base, localStatus: "processing", localStatusChanged: current !== "processing" };
    case "completed":
      return { ...base, localStatus: "completed", localStatusChanged: true, customerMessage: null };
    case "cancelled":
      return {
        ...base,
        localStatus: "cancelled",
        localStatusChanged: true,
        refundAmount: price,
        refundReason: "Refund: order cancelled by supplier",
        customerMessage: "The supplier cancelled this order. The order amount was returned to your wallet.",
        cancelledOrFailed: true,
      };
    case "failed":
      return {
        ...base,
        localStatus: "failed",
        localStatusChanged: true,
        refundAmount: price,
        refundReason: "Refund: order failed at supplier",
        customerMessage: "The supplier could not complete this order. The order amount was returned to your wallet.",
        cancelledOrFailed: true,
      };
    case "partial": {
      let refundAmount = 0;
      let localStatus: string = "partial";
      let customerMessage: string | null | undefined;

      if (remaining != null && quantity > 0) {
        const undelivered = Math.min(quantity, Math.max(0, remaining));
        refundAmount = round2(price * (undelivered / quantity));
        if (refundAmount >= price && price > 0) {
          // Zero successful delivery: no sale, no profit; refund the full amount.
          localStatus = "failed";
          customerMessage = "The supplier could not deliver this order. The order amount was returned to your wallet.";
        } else if (refundAmount <= 0) {
          localStatus = "completed";
          customerMessage = null;
        } else {
          customerMessage = `The supplier delivered part of this order. ${undelivered.toLocaleString()} units were not delivered and were refunded to your wallet.`;
        }
      } else {
        // Supplier reports partial without a delivery count. Keep it in the
        // partial bucket; recognition stays at ₦0 until a refund or count exists.
        customerMessage = "The supplier reported a partial delivery. Our team is checking the delivered quantity and any refund.";
      }

      return {
        ...base,
        localStatus,
        localStatusChanged: true,
        refundAmount,
        refundReason: `Partial refund: ${quantity > 0 && remaining != null ? quantity - Math.max(0, Math.min(quantity, remaining)) : 0} of ${quantity} delivered`,
        customerMessage,
      };
    }
    default:
      return base;
  }
}
