/**
 * Rules for customer order cancellation.
 *
 * A customer may cancel an order only before the supplier starts it. These
 * pure helpers are shared by the My Orders page and the server function so the
 * same wording, supplier checks and response parsing are used everywhere.
 */

export type SupplierStatusKind =
  | "pending"
  | "started"
  | "completed"
  | "partial"
  | "cancelled"
  | "failed"
  | "unknown";

export type SupplierCancelCheck = {
  eligible: boolean;
  kind: SupplierStatusKind;
  supplierStatus: string;
  message: string;
};

export function normalizeSupplierStatus(raw: unknown): string {
  return String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

export function supplierStatusKind(raw: unknown): SupplierStatusKind {
  const status = normalizeSupplierStatus(raw);
  if (status === "pending" || status === "queued" || status === "submitted") return "pending";
  if (
    status === "in_progress" ||
    status === "inprogress" ||
    status === "processing" ||
    status === "active" ||
    status === "running" ||
    status === "started"
  ) {
    return "started";
  }
  if (status === "completed" || status === "complete") return "completed";
  if (status === "partial" || status === "partially_completed") return "partial";
  if (status === "canceled" || status === "cancelled") return "cancelled";
  if (status === "fail" || status === "failed") return "failed";
  return "unknown";
}

/** True when a local order row may still be cancelled by the customer. */
export function isOrderCancellable(
  status: string | null | undefined,
  refundedAmount?: number | null,
  price?: number | null,
): boolean {
  const raw = String(status ?? "").trim().toLowerCase();
  if (raw !== "pending" && raw !== "processing") return false;
  const refunded = Number(refundedAmount ?? 0);
  const total = Number(price ?? 0);
  if (total > 0 && refunded >= total) return false;
  return true;
}

/** Clear explanation for an order that cannot be cancelled, or null when it can. */
export function localCancelIneligibleMessage(
  status: string | null | undefined,
  refundedAmount?: number | null,
  price?: number | null,
): string | null {
  const refunded = Number(refundedAmount ?? 0);
  const total = Number(price ?? 0);
  if (total > 0 && refunded >= total) return "This order has already been refunded.";
  const raw = String(status ?? "").trim().toLowerCase();
  switch (raw) {
    case "pending":
    case "processing":
      return null;
    case "completed":
      return "This order is already completed and cannot be cancelled.";
    case "partial":
      return "This order was delivered in part and cannot be cancelled.";
    case "cancelled":
    case "canceled":
      return "This order is already cancelled.";
    case "failed":
      return "This order already failed. Any refund was returned to your wallet.";
    case "refunded":
      return "This order was already refunded.";
    default:
      return "This order cannot be cancelled.";
  }
}

/**
 * Read the supplier's status response before cancellation.
 *
 * Only a Pending order with the full quantity still remaining is eligible.
 * Anything that has started, finished or already ended is refused with a
 * customer-readable reason. An already-cancelled supplier order is reported as
 * "cancelled" so the server can sync the status and refund safely.
 */
export function checkSupplierBeforeCancel(res: any, quantity?: number | null): SupplierCancelCheck {
  const supplierStatus = String(res?.status ?? "").trim();
  if (!res || typeof res !== "object") {
    return {
      eligible: false,
      kind: "unknown",
      supplierStatus,
      message: "The supplier gave no status for this order, so it cannot be cancelled now.",
    };
  }
  if (res.error) {
    return {
      eligible: false,
      kind: "unknown",
      supplierStatus,
      message: `The supplier could not report this order: ${String(res.error)}`,
    };
  }

  const kind = supplierStatusKind(res.status);
  const remainsRaw = String(res.remains ?? "").trim();
  const remains = remainsRaw !== "" && Number.isFinite(Number(remainsRaw)) ? Number(remainsRaw) : null;
  const qty = quantity != null && Number.isFinite(Number(quantity)) ? Number(quantity) : null;

  if (kind === "pending") {
    if (remains != null && qty != null && remains < qty) {
      return {
        eligible: false,
        kind: "started",
        supplierStatus,
        message: "The supplier has already begun this order, so it can no longer be cancelled.",
      };
    }
    return {
      eligible: true,
      kind,
      supplierStatus,
      message: "The order has not started at the supplier.",
    };
  }
  if (kind === "started") {
    return {
      eligible: false,
      kind,
      supplierStatus,
      message: "The supplier has already started this order, so it can no longer be cancelled.",
    };
  }
  if (kind === "completed") {
    return {
      eligible: false,
      kind,
      supplierStatus,
      message: "This order is already completed and cannot be cancelled.",
    };
  }
  if (kind === "partial") {
    return {
      eligible: false,
      kind,
      supplierStatus,
      message: "The supplier delivered part of this order, so it can no longer be cancelled.",
    };
  }
  if (kind === "cancelled") {
    return {
      eligible: false,
      kind,
      supplierStatus,
      message: "The supplier has already cancelled this order.",
    };
  }
  if (kind === "failed") {
    return {
      eligible: false,
      kind,
      supplierStatus,
      message: "The supplier already marked this order as failed.",
    };
  }
  return {
    eligible: false,
    kind: "unknown",
    supplierStatus,
    message: `The supplier reports "${supplierStatus || "an unknown status"}", so this order cannot be cancelled automatically.`,
  };
}

/**
 * Read the supplier's cancel response. N1 Panel answers with an array such as
 * `[{ "order": 123, "cancel": 1 }]` and puts a refusal inside `cancel.error`.
 */
export function parseCancelResponse(res: any, orderId: string): { accepted: boolean; error: string | null } {
  const id = String(orderId ?? "");
  if (res && typeof res === "object" && !Array.isArray(res) && res.error && res.cancel === undefined) {
    return { accepted: false, error: String(res.error) };
  }

  let entry: any = null;
  if (Array.isArray(res)) {
    entry = res.find((item) => String(item?.order ?? item?.id ?? "") === id) ?? res[0] ?? null;
  } else if (res && typeof res === "object") {
    if (res[id] !== undefined) entry = { order: id, cancel: res[id] };
    else if (String(res.order ?? "") === id) entry = res;
    else if (res.cancel !== undefined) entry = res;
  }

  if (!entry) {
    const error = res && typeof res === "object" && res.error ? String(res.error) : null;
    return { accepted: false, error: error ?? "The supplier did not answer for this order." };
  }

  const cancel = entry.cancel ?? entry.result;
  if (cancel && typeof cancel === "object") {
    return { accepted: false, error: String(cancel.error ?? "The supplier refused the cancellation.") };
  }
  // N1 Panel answers with a positive cancel reference (for example 874520).
  // The API docs show 1, so accept both 1 and any positive number/string.
  if (typeof cancel === "number" && Number.isFinite(cancel) && cancel > 0) {
    return { accepted: true, error: null };
  }
  const text = String(cancel ?? "").trim().toLowerCase();
  if (cancel === true || text === "true" || text === "success" || text === "ok") {
    return { accepted: true, error: null };
  }
  if (/^\d+$/.test(text) && Number(text) > 0) {
    return { accepted: true, error: null };
  }
  const error =
    typeof cancel === "string" && cancel.trim() && !/^(0|false|no|error)$/i.test(cancel.trim())
      ? cancel
      : String(entry.error ?? "The supplier refused the cancellation.");
  return { accepted: false, error };
}
