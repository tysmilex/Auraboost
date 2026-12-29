import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowUpDown,
  Ban,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Loader2,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { syncOrderStatus } from "@/lib/smm.functions";
import { cancelMyOrder, listMyOrders } from "@/lib/customer-orders.functions";
import { ORDER_TABS, matchesTab, statusMeta, type OrderTab } from "@/lib/order-status";
import { dripfeedSummary } from "@/lib/marketplace/dripfeed";
import { isOrderCancellable } from "@/lib/marketplace/cancel-rules";
import { useCurrency } from "@/components/CurrencyProvider";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/orders")({
  head: () => ({ meta: [{ title: "Orders | AuraBoost" }] }),
  validateSearch: (search: Record<string, unknown>): { order?: string } =>
    typeof search.order === "string" ? { order: search.order } : {},
  component: OrdersPage,
});

const PAGE_SIZES = [10, 25, 50];

function OrderStatusBadge({ status }: { status: string | null | undefined }) {
  const meta = statusMeta(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold ${meta.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

function OrdersPage() {
  const { user } = Route.useRouteContext();
  const { order: focusOrder } = Route.useSearch();
  const { format } = useCurrency();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const sync = useServerFn(syncOrderStatus);
  const listOrders = useServerFn(listMyOrders);
  const cancelOrder = useServerFn(cancelMyOrder);

  const [syncing, setSyncing] = useState<string | null>(null);
  const [tab, setTab] = useState<OrderTab>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [cancelTarget, setCancelTarget] = useState<any | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelNotice, setCancelNotice] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null);
  const sawCancelWaiting = useRef(false);

  // `orders` is server-only (no browser SELECT grant), so the customer's own
  // orders are fetched through an authenticated server function.
  const { data: orders = [], error, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["orders", user.id],
    queryFn: async () => (await listOrders({})).orders,
    // Refresh automatically so new orders, status changes and refunds appear
    // without the customer reloading the page. This also picks up supplier
    // cancellation confirmations.
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    staleTime: 5_000,
    retry: 2,
  });

  // "View order" from a notification opens this page with the order id.
  useEffect(() => {
    if (focusOrder) {
      setQuery(focusOrder);
      setTab("all");
      setPage(1);
    }
  }, [focusOrder]);

  // The supplier confirms a cancel request asynchronously. Check those orders
  // every few seconds so the final status and wallet refund arrive on their own.
  useEffect(() => {
    const waiting = (orders as any[]).filter(
      (row) =>
        ["pending", "processing"].includes(String(row.status)) &&
        /cancel\s*request/i.test(String(row.provider_status ?? "")) &&
        Boolean(row.provider_order_id),
    );
    if (!waiting.length) {
      if (sawCancelWaiting.current) {
        sawCancelWaiting.current = false;
        setCancelNotice({
          tone: "success",
          text: "The supplier confirmed the cancellation. The order amount was returned to your wallet.",
        });
        toast.success("Order cancelled and refunded");
      }
      return;
    }
    sawCancelWaiting.current = true;
    let stopped = false;
    async function checkWaiting() {
      for (const row of waiting) {
        if (stopped) return;
        try {
          await sync({ data: { orderId: String(row.id) } });
        } catch {
          // Keep the request pending; the next check tries again.
        }
      }
      if (stopped) return;
      await qc.invalidateQueries({ queryKey: ["orders", user.id] });
      qc.invalidateQueries({ queryKey: ["wallet", user.id] });
      qc.invalidateQueries({ queryKey: ["transactions", user.id] });
    }
    void checkWaiting();
    const timer = window.setInterval(checkWaiting, 5000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [orders, qc, sync, user.id]);

  const counts = useMemo(() => {
    const base: Record<string, number> = { all: orders.length };
    for (const order of orders as any[]) {
      const key = statusMeta(order.status).key;
      base[key] = (base[key] ?? 0) + 1;
    }
    return base;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (orders as any[]).filter((order) => {
      if (!matchesTab(order.status, tab)) return false;
      if (!q) return true;
      return `${order.id} ${order.services?.name ?? ""} ${order.services?.platform ?? ""} ${order.link ?? ""}`
        .toLowerCase()
        .includes(q);
    });
    return list.sort((a, b) => {
      const diff = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      return sort === "newest" ? -diff : diff;
    });
  }, [orders, tab, query, sort]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const paged = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  useEffect(() => {
    setPage(1);
  }, [tab, query, pageSize, sort]);

  function toggleSelected(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllOnPage() {
    const ids = paged.map((order: any) => String(order.id));
    const everySelected = ids.every((id) => selected.has(id));
    setSelected((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (everySelected) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  }

  function toggleExpanded(id: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Your browser blocked clipboard access.");
    }
  }

  async function refresh(id: string) {
    setSyncing(id);
    try {
      await sync({ data: { orderId: id } });
      await qc.invalidateQueries({ queryKey: ["orders", user.id] });
      toast.success("Status updated");
    } catch (e: any) {
      toast.error(e.message ?? "Could not refresh status");
    } finally {
      setSyncing(null);
    }
  }

  function clearFocus() {
    setQuery("");
    navigate({ to: "/orders", search: {}, replace: true });
  }

  async function confirmCancel() {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      const result = await cancelOrder({ data: { orderId: String(cancelTarget.id) } });
      if (result.ok) {
        toast.success(result.message);
        setCancelNotice({ tone: "success", text: result.message });
        await Promise.all([
          qc.invalidateQueries({ queryKey: ["orders", user.id] }),
          qc.invalidateQueries({ queryKey: ["wallet", user.id] }),
          qc.invalidateQueries({ queryKey: ["transactions", user.id] }),
          qc.invalidateQueries({ queryKey: ["dashboardStats", user.id] }),
        ]);
      } else if (result.code === "pending_confirmation") {
        toast.message("Cancellation requested", { description: result.error });
        setCancelNotice({ tone: "info", text: result.error });
        qc.invalidateQueries({ queryKey: ["orders", user.id] });
      } else {
        toast.error(result.error);
        setCancelNotice({ tone: "error", text: result.error });
        qc.invalidateQueries({ queryKey: ["orders", user.id] });
      }
    } catch (e: any) {
      const message = e instanceof Error ? e.message : "Could not cancel this order right now.";
      toast.error(message);
      setCancelNotice({ tone: "error", text: message });
    } finally {
      setCancelling(false);
      setCancelTarget(null);
    }
  }

  return (
    <div className="space-y-4 animate-float-up sm:space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-black sm:text-3xl">My Orders</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {filtered.length.toLocaleString()} order{filtered.length === 1 ? "" : "s"} shown
            {selected.size > 0 ? ` · ${selected.size} selected` : ""}
          </p>
        </div>
        <Link
          to="/services"
          preload="intent"
          className="inline-flex h-10 items-center rounded-xl bg-primary px-4 text-sm font-bold text-white hover:bg-primary-hover"
        >
          New order
        </Link>
      </div>

      {/* Status tabs */}
      <div
        className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide"
        role="tablist"
        aria-label="Filter orders by status"
      >
        {ORDER_TABS.map((item) => {
          const active = tab === item.key;
          const count = counts[item.key] ?? 0;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.key)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? "border-primary bg-primary text-white"
                  : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
              }`}
            >
              {item.label}
              <span
                className={`rounded-full px-1.5 text-[10px] tabular-nums ${
                  active ? "bg-white/20 text-white" : "bg-secondary text-muted-foreground"
                }`}
              >
                {count.toLocaleString()}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search and sort */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by order ID, service, link or platform"
            aria-label="Search orders"
            className="h-12 w-full rounded-xl border border-input bg-card pl-10 pr-12 text-base outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25 sm:h-11 sm:text-sm"
          />
          {query && (
            <button
              type="button"
              onClick={clearFocus}
              aria-label="Clear search"
              className="absolute right-0.5 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-secondary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <label className="inline-flex h-12 flex-1 items-center gap-2 rounded-xl border border-input bg-card px-3 text-sm sm:h-11 sm:flex-none">
            <ArrowUpDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <span className="sr-only">Sort orders</span>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as "newest" | "oldest")}
              className="-mr-1 cursor-pointer appearance-none rounded bg-transparent pr-4 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </label>
          <label className="inline-flex h-12 flex-1 items-center gap-2 rounded-xl border border-input bg-card px-3 text-sm sm:h-11 sm:flex-none">
            <span className="text-muted-foreground">Show</span>
            <select
              value={pageSize}
              onChange={(event) => setPageSize(Number(event.target.value))}
              className="-mr-1 cursor-pointer appearance-none rounded bg-transparent pr-4 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm">
          <span>We could not load your orders just now. {error instanceof Error ? error.message : "Please try again."}</span>
          <button type="button" onClick={() => void refetch()} className="font-bold underline underline-offset-2">
            Try again
          </button>
        </div>
      )}
      {isFetching && !isLoading && (
        <p className="text-right text-xs text-muted-foreground" role="status">Updating orders…</p>
      )}

      {cancelNotice && (
        <div
          role={cancelNotice.tone === "error" ? "alert" : "status"}
          className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${
            cancelNotice.tone === "error"
              ? "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
              : cancelNotice.tone === "info"
                ? "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
                : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
          }`}
        >
          <p className="min-w-0 flex-1">{cancelNotice.text}</p>
          <button
            type="button"
            onClick={() => setCancelNotice(null)}
            aria-label="Dismiss cancellation message"
            className="-my-1 grid h-8 w-8 shrink-0 place-items-center rounded-full hover:bg-black/5"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="grid place-items-center rounded-2xl border border-border bg-card p-12">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <p className="text-sm font-semibold">No order matches this view.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {orders.length ? "Try another status, or clear the search." : "You have not placed an order yet."}
          </p>
          <Link to="/services" preload="intent" className="mt-4 inline-flex h-10 items-center rounded-xl bg-primary px-4 text-sm font-bold text-white">
            Browse services
          </Link>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-2xl border border-border bg-card lg:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-sm">
                <thead className="bg-secondary/60 text-[10px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="w-10 px-3 py-2.5">
                      <input
                        type="checkbox"
                        aria-label="Select all orders on this page"
                        checked={paged.length > 0 && paged.every((order: any) => selected.has(String(order.id)))}
                        onChange={toggleAllOnPage}
                        className="h-4 w-4 accent-[#ff6a00]"
                      />
                    </th>
                    <th className="px-3 py-2.5 text-left">ID</th>
                    <th className="px-3 py-2.5 text-left">Date</th>
                    <th className="px-3 py-2.5 text-left">Link</th>
                    <th className="px-3 py-2.5 text-right">Charge</th>
                    <th className="px-3 py-2.5 text-right">Start</th>
                    <th className="px-3 py-2.5 text-right">Quantity</th>
                    <th className="px-3 py-2.5 text-left">Service</th>
                    <th className="px-3 py-2.5 text-left">Status</th>
                    <th className="px-3 py-2.5 text-right">Remains</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {paged.map((order: any) => {
                    const id = String(order.id);
                    const active = ["pending", "processing"].includes(order.status);
                    return (
                      <tr key={id} className={selected.has(id) ? "bg-primary-light/60" : "hover:bg-secondary/30"}>
                        <td className="px-3 py-3 align-top">
                          <input
                            type="checkbox"
                            aria-label={`Select order ${id}`}
                            checked={selected.has(id)}
                            onChange={() => toggleSelected(id)}
                            className="h-4 w-4 accent-[#ff6a00]"
                          />
                        </td>
                        <td className="px-3 py-3 align-top">
                          <button
                            type="button"
                            onClick={() => copy(id, "Order ID")}
                            title="Copy order ID"
                            className="inline-flex items-center gap-1 font-mono text-xs font-bold hover:text-primary-dark"
                          >
                            #{id.slice(0, 8)}
                            <Copy className="h-3 w-3 opacity-60" aria-hidden="true" />
                          </button>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 align-top text-xs text-muted-foreground">
                          {new Date(order.created_at).toLocaleDateString()}
                          <span className="block">
                            {new Date(order.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </td>
                        <td className="max-w-[14rem] px-3 py-3 align-top">
                          <a
                            href={order.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-start gap-1 text-xs text-muted-foreground hover:text-primary-dark"
                          >
                            <span className="break-all">{order.link}</span>
                            <ExternalLink className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                          </a>
                          <button
                            type="button"
                            onClick={() => copy(order.link, "Link")}
                            className="mt-1 inline-flex items-center gap-1 text-[10px] text-muted-foreground hover:text-primary-dark"
                          >
                            <Copy className="h-2.5 w-2.5" aria-hidden="true" /> Copy
                          </button>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-right align-top font-semibold tabular-nums">
                          {format(Number(order.price))}
                        </td>
                        <td className="px-3 py-3 text-right align-top tabular-nums">
                          {order.start_count != null ? Number(order.start_count).toLocaleString() : "—"}
                        </td>
                        <td className="px-3 py-3 text-right align-top tabular-nums">
                          {Number(order.quantity).toLocaleString()}
                        </td>
                        <td className="max-w-[15rem] px-3 py-3 align-top">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-primary-dark">
                            {order.services?.platform}
                          </span>
                          <span className="break-words text-xs font-semibold">{order.services?.name}</span>
                          {order.dripfeed && (
                            <span className="mt-0.5 block text-[10px] font-semibold text-primary-dark">
                              {dripfeedSummary(order.dripfeed, order.dripfeed_runs, order.dripfeed_interval, order.dripfeed_batch_quantity)}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 align-top">
                          <div className="flex items-center gap-1.5">
                            <OrderStatusBadge status={order.status} />
                            {active && order.provider_order_id && (
                              <button
                                type="button"
                                onClick={() => refresh(id)}
                                disabled={syncing === id}
                                aria-label="Refresh this order status"
                                className="grid h-6 w-6 place-items-center rounded-full border border-border text-muted-foreground hover:border-primary hover:text-primary-dark disabled:opacity-50"
                              >
                                {syncing === id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <RefreshCw className="h-3 w-3" />
                                )}
                              </button>
                            )}
                          </div>
                          {isOrderCancellable(order.status, order.refunded_amount, order.price) && (
                            <button
                              type="button"
                              onClick={() => {
                                setCancelNotice(null);
                                setCancelTarget(order);
                              }}
                              className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700 transition-colors hover:bg-red-100 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                            >
                              <Ban className="h-3 w-3" aria-hidden="true" /> Cancel &amp; refund
                            </button>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right align-top tabular-nums">
                          {order.remains != null ? Number(order.remains).toLocaleString() : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile cards */}
          <div className="space-y-2.5 lg:hidden">
            {paged.map((order: any) => {
              const id = String(order.id);
              const open = expanded.has(id);
              const meta = statusMeta(order.status);
              return (
                <article key={id} className="overflow-hidden rounded-2xl border border-border bg-card">
                  <button
                    type="button"
                    onClick={() => toggleExpanded(id)}
                    aria-expanded={open}
                    className="w-full px-4 py-3 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold">#{id.slice(0, 8)}</span>
                      <OrderStatusBadge status={order.status} />
                    </div>
                    <p className="mt-1.5 break-words text-sm font-semibold leading-snug">{order.services?.name}</p>
                    <p className="mt-0.5 break-words text-[11px] text-muted-foreground">
                      {order.services?.platform} · {new Date(order.created_at).toLocaleString()}
                    </p>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                      <div>
                        <p className="text-muted-foreground">Charge</p>
                        <p className="break-words font-bold tabular-nums">{format(Number(order.price))}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Quantity</p>
                        <p className="font-semibold tabular-nums">{Number(order.quantity).toLocaleString()}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Remains</p>
                        <p className="font-semibold tabular-nums">
                          {order.remains != null ? Number(order.remains).toLocaleString() : "—"}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                      <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
                      {open ? "Hide details" : "Show details"}
                    </div>
                  </button>

                  {open && (
                    <div className="space-y-2 border-t border-border px-4 py-3 text-xs">
                      <p className="text-muted-foreground">Link</p>
                      <div className="flex items-start gap-2">
                        <a href={order.link} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 break-all font-medium hover:text-primary-dark">
                          {order.link}
                        </a>
                        <button type="button" onClick={() => copy(order.link, "Link")} aria-label="Copy link" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-primary-dark">
                          <Copy className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                      {order.dripfeed && (
                        <p className="rounded-lg border border-primary/25 bg-primary-light px-2.5 py-1.5 text-[11px] font-medium text-primary-dark">
                          {dripfeedSummary(order.dripfeed, order.dripfeed_runs, order.dripfeed_interval, order.dripfeed_batch_quantity)}
                        </p>
                      )}
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <p className="text-muted-foreground">Start count</p>
                          <p className="font-semibold tabular-nums">
                            {order.start_count != null ? Number(order.start_count).toLocaleString() : "—"}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Status</p>
                          <p className={`font-semibold ${meta.key === "completed" ? "text-emerald-600" : ""}`}>{meta.label}</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1 pt-1">
                        <button type="button" onClick={() => copy(id, "Order ID")} className="inline-flex min-h-11 items-center gap-1 px-2 text-[11px] font-semibold text-muted-foreground hover:text-foreground">
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Copy order ID
                        </button>
                        {["pending", "processing"].includes(order.status) && order.provider_order_id && (
                          <button
                            type="button"
                            onClick={() => refresh(id)}
                            disabled={syncing === id}
                            className="inline-flex min-h-11 items-center gap-1 px-2 text-[11px] font-semibold text-primary-dark disabled:opacity-50"
                          >
                            {syncing === id ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
                            Refresh status
                          </button>
                        )}
                        {isOrderCancellable(order.status, order.refunded_amount, order.price) && (
                          <button
                            type="button"
                            onClick={() => {
                              setCancelNotice(null);
                              setCancelTarget(order);
                            }}
                            className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 text-[11px] font-bold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                          >
                            <Ban className="h-3.5 w-3.5" aria-hidden="true" /> Cancel &amp; refund
                          </button>
                        )}
                        <Link
                          to="/tickets"
                          search={{ order: id }}
                          className="inline-flex min-h-11 items-center gap-1 px-2 text-[11px] font-semibold text-primary-dark underline underline-offset-2"
                        >
                          Get help
                        </Link>
                      </div>
                      {order.error_message && <p className="text-[11px] text-red-600">{order.error_message}</p>}
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Page {currentPage} of {pageCount} · {filtered.length.toLocaleString()} order
              {filtered.length === 1 ? "" : "s"}
            </p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                disabled={currentPage <= 1}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-card px-3 text-sm font-semibold disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Prev
              </button>
              <button
                type="button"
                onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
                disabled={currentPage >= pageCount}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-card px-3 text-sm font-semibold disabled:opacity-40"
              >
                Next <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </>
      )}

      <AlertDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open && !cancelling) setCancelTarget(null);
        }}
      >
        <AlertDialogContent className="rounded-2xl border-border bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-black">Cancel this order?</AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-6 text-muted-foreground">
              We will check with the supplier first. If this order has not started, we will cancel it and return{" "}
              <span className="font-bold text-foreground">
                {cancelTarget ? format(Number(cancelTarget.price ?? 0)) : ""}
              </span>{" "}
              to your wallet. If the supplier has already started it, the order cannot be cancelled and no refund is
              made.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelling} className="h-11 rounded-xl">
              Keep order
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={cancelling}
              onClick={(event) => {
                event.preventDefault();
                void confirmCancel();
              }}
              className="h-11 rounded-xl bg-red-600 text-white hover:bg-red-700"
            >
              {cancelling ? (
                <>
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
                  Checking supplier…
                </>
              ) : (
                "Cancel & refund"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
