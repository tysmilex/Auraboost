/**
 * Shared sales, cost and profit rules for every AuraBoost report.
 *
 * The same function is used by the admin dashboard, financial report, N1 report,
 * customer list and order records so one order can never show two different
 * figures. Figures are always derived from the stored order, refund and supplier
 * cost snapshot; original payments and order history are never rewritten.
 *
 * Rules:
 * - Completed orders count as sales, less any refunded amount.
 * - Pending and processing orders are not sales yet.
 * - Failed, cancelled and fully refunded orders count as ₦0 sales and profit.
 * - Partial orders (or completed orders with a partial refund) count only the
 *   delivered value. Supplier cost is matched to the delivered share, which
 *   reverses profit on the undelivered/refunded part too.
 * - An order with zero successful delivery always counts as ₦0.
 * - Missing supplier cost does not inflate profit: profit is null for that order
 *   and the summary reports how many orders have unknown cost.
 */

export type OrderFinancialInput = {
  id?: string | null;
  status?: string | null;
  price?: number | string | null;
  provider_cost_ngn?: number | string | null;
  refunded_amount?: number | string | null;
  quantity?: number | string | null;
  remains?: number | string | null;
};

export type FinancialStatus =
  | "pending"
  | "processing"
  | "completed"
  | "partial"
  | "cancelled"
  | "failed"
  | "refunded"
  | "other";

export type OrderFinancials = {
  status: FinancialStatus;
  /** Effective status for display: a partially delivered/refunded order is partial. */
  effectiveStatus: FinancialStatus;
  grossAmount: number;
  refundedAmount: number;
  recognisedRevenue: number;
  deliveredShare: number;
  /** Full supplier cost stored on the order, or null when it was never recorded. */
  fullSupplierCost: number | null;
  costKnown: boolean;
  /** Supplier cost matched to the recognised (delivered) portion. */
  supplierCost: number;
  /** Revenue - recognised supplier cost; null when the supplier cost is unknown. */
  profit: number | null;
  recognised: boolean;
};

export type FinancialSummary = {
  orderCount: number;
  recognisedCount: number;
  revenue: number;
  supplierCost: number;
  /** Revenue - recognised supplier cost. Same as profit; named for gross-profit reports. */
  grossProfit: number;
  /** Realised profit before deposit processing fees. Unknown-cost orders add 0. */
  profit: number;
  refundedAmount: number;
  /** Full value of orders that do not count as sales (pending, cancelled, failed, fully refunded, etc.). */
  excludedValue: number;
  unknownCostOrders: number;
  unknownCostRevenue: number;
  counts: Record<FinancialStatus, number>;
};

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function num(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function numOrNull(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function clampShare(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function normaliseFinancialStatus(status: string | null | undefined): FinancialStatus {
  const text = String(status ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  switch (text) {
    case "pending":
      return "pending";
    case "processing":
    case "in_progress":
    case "inprogress":
    case "submitted":
    case "queued":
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
    case "refunded":
    case "refund":
      return "refunded";
    default:
      return "other";
  }
}

export function orderFinancials(order: OrderFinancialInput): OrderFinancials {
  const status = normaliseFinancialStatus(order?.status);
  const price = round2(Math.max(0, num(order?.price)));
  const quantity = Math.max(0, num(order?.quantity));
  const remains = numOrNull(order?.remains);
  const fullSupplierCost = numOrNull(order?.provider_cost_ngn);
  const rawRefunded = Math.min(price, Math.max(0, num(order?.refunded_amount)));

  // A legacy "refunded" order without a saved refunded_amount is a full refund.
  const refundedAmount = status === "refunded" && rawRefunded === 0 && price > 0 ? price : rawRefunded;

  // Zero successful delivery can never count as a sale, whatever the label says.
  const zeroDelivered = quantity > 0 && remains != null && remains >= quantity;

  let deliveredShare = 0;
  if (!zeroDelivered) {
    switch (status) {
      case "completed":
        deliveredShare = 1;
        break;
      case "partial": {
        if (quantity > 0 && remains != null) {
          deliveredShare = clampShare((quantity - Math.max(0, remains)) / quantity);
        } else if (refundedAmount > 0 && price > 0) {
          deliveredShare = clampShare((price - refundedAmount) / price);
        } else {
          // Partial without delivery count or refund: do not guess and overstate sales.
          deliveredShare = 0;
        }
        break;
      }
      case "refunded":
        deliveredShare = price > 0 ? clampShare((price - refundedAmount) / price) : 0;
        break;
      default:
        deliveredShare = 0;
    }
  }

  // Never recognise any amount that was refunded.
  const unrefundedShare = price > 0 ? clampShare((price - refundedAmount) / price) : 0;
  const recognisedShare = ["completed", "partial", "refunded"].includes(status)
    ? Math.min(deliveredShare, unrefundedShare)
    : 0;

  const recognisedRevenue = round2(price * recognisedShare);
  const recognised = recognisedRevenue > 0;
  const costKnown = fullSupplierCost != null;
  const supplierCost = costKnown ? round2(Math.max(0, fullSupplierCost) * recognisedShare) : 0;
  const profit = costKnown ? round2(recognisedRevenue - supplierCost) : null;

  let effectiveStatus: FinancialStatus = status;
  if (recognised && status !== "pending" && status !== "processing" && status !== "cancelled" && status !== "failed") {
    effectiveStatus = recognisedShare < 0.9999 ? "partial" : "completed";
  } else if (
    !recognised &&
    price > 0 &&
    refundedAmount >= price &&
    ["completed", "partial", "refunded"].includes(status)
  ) {
    effectiveStatus = "refunded";
  }

  return {
    status,
    effectiveStatus,
    grossAmount: price,
    refundedAmount,
    recognisedRevenue,
    deliveredShare: recognisedShare,
    fullSupplierCost,
    costKnown,
    supplierCost,
    profit: recognised ? profit : 0,
    recognised,
  };
}

export function summarizeOrderFinancials(orders: Array<OrderFinancialInput | null | undefined>): FinancialSummary {
  const counts: Record<FinancialStatus, number> = {
    pending: 0,
    processing: 0,
    completed: 0,
    partial: 0,
    cancelled: 0,
    failed: 0,
    refunded: 0,
    other: 0,
  };
  let revenue = 0;
  let supplierCost = 0;
  let profit = 0;
  let refundedAmount = 0;
  let excludedValue = 0;
  let recognisedCount = 0;
  let unknownCostOrders = 0;
  let unknownCostRevenue = 0;
  let orderCount = 0;

  for (const order of orders ?? []) {
    if (!order) continue;
    orderCount += 1;
    const f = orderFinancials(order);
    counts[f.effectiveStatus] += 1;
    refundedAmount += f.refundedAmount;
    if (f.recognised) {
      recognisedCount += 1;
      revenue += f.recognisedRevenue;
      supplierCost += f.supplierCost;
      if (f.costKnown) {
        profit += f.profit ?? 0;
      } else {
        unknownCostOrders += 1;
        unknownCostRevenue += f.recognisedRevenue;
      }
    } else {
      excludedValue += f.grossAmount;
    }
  }

  const roundedRevenue = round2(revenue);
  const roundedCost = round2(supplierCost);
  return {
    orderCount,
    recognisedCount,
    revenue: roundedRevenue,
    supplierCost: roundedCost,
    grossProfit: round2(profit),
    profit: round2(profit),
    refundedAmount: round2(refundedAmount),
    excludedValue: round2(excludedValue),
    unknownCostOrders,
    unknownCostRevenue: round2(unknownCostRevenue),
    counts,
  };
}
