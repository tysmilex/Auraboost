/**
 * Order status labels, colours and filters.
 *
 * The database stores a small set of raw statuses. This module maps them to the
 * labels a customer sees on the Orders page and in notifications, so one place
 * decides the wording and the colour.
 */

export type StatusKey =
  | "pending"
  | "in_progress"
  | "completed"
  | "partial"
  | "processing"
  | "canceled"
  | "refunded";

export type StatusMeta = {
  key: StatusKey;
  label: string;
  /** Badge classes (text + soft background), readable in light and dark. */
  badge: string;
  /** Small solid dot colour. */
  dot: string;
};

const STATUS: Record<StatusKey, StatusMeta> = {
  pending: {
    key: "pending",
    label: "Pending",
    badge: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
    dot: "bg-amber-500",
  },
  in_progress: {
    key: "in_progress",
    label: "In Progress",
    badge: "bg-[#FFE3D2] text-[#A84200] dark:bg-[#3a2415] dark:text-[#ffb27a]",
    dot: "bg-[#ff6a00]",
  },
  completed: {
    key: "completed",
    label: "Completed",
    badge: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
    dot: "bg-emerald-500",
  },
  partial: {
    key: "partial",
    label: "Partial",
    badge: "bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300",
    dot: "bg-orange-500",
  },
  processing: {
    key: "processing",
    label: "Processing",
    badge: "bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300",
    dot: "bg-purple-500",
  },
  canceled: {
    key: "canceled",
    label: "Canceled",
    badge: "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300",
    dot: "bg-red-500",
  },
  refunded: {
    key: "refunded",
    label: "Refunded",
    badge: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    dot: "bg-slate-400",
  },
};

/** Map a raw stored status (any provider wording) to a display status. */
export function statusMeta(raw: string | null | undefined): StatusMeta {
  const text = String(raw ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (text === "in_progress" || text === "active" || text === "running" || text === "started") {
    return STATUS.in_progress;
  }
  if (text === "complete" || text === "completed") return STATUS.completed;
  if (text === "partial" || text === "partially_completed") return STATUS.partial;
  if (text === "processing" || text === "submitted" || text === "queued") return STATUS.processing;
  if (text === "fail" || text === "failed") {
    // A failed order keeps the cancelled colours and tab, but says "Failed".
    return { ...STATUS.canceled, label: "Failed" };
  }
  if (text === "cancelled" || text === "canceled") {
    return STATUS.canceled;
  }
  if (text === "refunded" || text === "refund") return STATUS.refunded;
  if (text === "pending" || text === "") return STATUS.pending;
  // Unknown wording: show it as Pending so the page still works.
  return { ...STATUS.pending, label: String(raw ?? "Pending") };
}

export type OrderTab = "all" | StatusKey;

export const ORDER_TABS: { key: OrderTab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "in_progress", label: "In Progress" },
  { key: "completed", label: "Completed" },
  { key: "partial", label: "Partial" },
  { key: "processing", label: "Processing" },
  { key: "canceled", label: "Failed / Canceled" },
];

/** True when an order belongs to the selected tab. */
export function matchesTab(rawStatus: string | null | undefined, tab: OrderTab): boolean {
  if (tab === "all") return true;
  return statusMeta(rawStatus).key === tab;
}
