import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { X } from "lucide-react";
import { listMyOrders } from "@/lib/customer-orders.functions";
import { statusMeta } from "@/lib/order-status";

/**
 * Order status pop-up.
 *
 * One small card shows the real details of an order when its status changes.
 * The card appears at the top of the page, closes by itself, and has a close
 * button. There is no bell, no centre and no list.
 *
 * Two real sources:
 *  - A placed order is shown at once.
 *  - A status change is found when the shared order list is read again.
 */

export type OrderUpdate = {
  /** Unique key: one pop-up per order and status. */
  key: string;
  orderRef: string;
  service: string;
  quantity: number;
  amount: number;
  status: string;
  /** ISO time of the order or of the status change. */
  date: string;
};

type OrderPopupValue = {
  showOrderUpdate: (update: Omit<OrderUpdate, "key"> & { key?: string }) => void;
};

const OrderPopupContext = createContext<OrderPopupValue>({ showOrderUpdate: () => {} });

export function useOrderPopup() {
  return useContext(OrderPopupContext);
}

/** How long one card stays on screen. */
const LIFETIME = 15_000;
const MAX_QUEUE = 4;

function seenKey(userId: string) {
  return `auraboost.order-status.v1.${userId}`;
}

function readSeen(userId: string): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(seenKey(userId));
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === "object" ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function naira(amount: number) {
  return `₦${Number(amount || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function OrderPopupProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const listOrders = useServerFn(listMyOrders);

  const seen = useRef<Record<string, string>>(readSeen(userId));
  const [queue, setQueue] = useState<OrderUpdate[]>([]);
  const timer = useRef<number | null>(null);
  const current = queue[0] ?? null;

  const showOrderUpdate = useCallback((update: Omit<OrderUpdate, "key"> & { key?: string }) => {
    const item: OrderUpdate = { ...update, key: update.key ?? `${update.orderRef}:${update.status}` };
    setQueue((list) => {
      if (list.some((entry) => entry.key === item.key)) return list;
      return [...list, item].slice(0, MAX_QUEUE);
    });
  }, []);

  const advance = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    setQueue((list) => list.slice(1));
  }, []);

  // Show the next card and start its timer.
  useEffect(() => {
    if (!current) return;
    timer.current = window.setTimeout(() => setQueue((list) => list.slice(1)), LIFETIME);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [current]);

  // The order list is shared with the Orders page, so this costs no extra read.
  const { data } = useQuery({
    queryKey: ["orders", userId],
    queryFn: async () => (await listOrders({})).orders,
    staleTime: 20_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  // A real status change opens a card.
  useEffect(() => {
    const orders = (data ?? []) as any[];
    if (!orders.length) return;

    const updates: OrderUpdate[] = [];
    for (const order of orders) {
      const id = String(order.id ?? "");
      if (!id) continue;
      const status = String(order.status ?? "");
      const previous = seen.current[id];
      if (previous && previous !== status) {
        updates.push({
          key: `${id}:${status}`,
          orderRef: id,
          service: order.services?.name ?? "Service",
          quantity: Number(order.quantity ?? 0),
          amount: Number(order.price ?? 0),
          status,
          date: new Date().toISOString(),
        });
      }
      seen.current[id] = status;
    }

    try {
      window.localStorage.setItem(seenKey(userId), JSON.stringify(seen.current));
    } catch {
      /* private mode: the map lasts for this visit only */
    }

    if (updates.length) {
      setQueue((list) => {
        const known = new Set(list.map((entry) => entry.key));
        const add = updates.filter((entry) => !known.has(entry.key));
        return add.length ? [...list, ...add].slice(0, MAX_QUEUE) : list;
      });
    }
  }, [data, userId]);

  const value = useMemo<OrderPopupValue>(() => ({ showOrderUpdate }), [showOrderUpdate]);
  const meta = current ? statusMeta(current.status) : null;

  return (
    <OrderPopupContext.Provider value={value}>
      {children}
      {current && meta && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-x-0 top-[7.5rem] z-[70] mx-auto w-[min(25rem,calc(100vw-1.5rem))] animate-float-up overflow-hidden rounded-2xl border border-white/10 bg-charcoal text-white shadow-2xl shadow-black/30 md:top-20"
        >
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
            <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-white/70">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
              Order update
            </p>
            <button
              type="button"
              onClick={advance}
              aria-label="Close order update"
              className="-mr-1 grid h-7 w-7 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 px-4 py-3.5">
            <div className="col-span-2 min-w-0">
              <dt className="text-[10px] font-bold uppercase tracking-wider text-white/50">Order Reference</dt>
              <dd className="mt-0.5 break-all font-mono text-[11px] font-semibold leading-snug">#{current.orderRef}</dd>
            </div>

            <div className="col-span-2 min-w-0">
              <dt className="text-[10px] font-bold uppercase tracking-wider text-white/50">Service Name</dt>
              <dd className="mt-0.5 text-[13px] font-semibold leading-snug">{current.service}</dd>
            </div>

            <div className="min-w-0">
              <dt className="text-[10px] font-bold uppercase tracking-wider text-white/50">Quantity</dt>
              <dd className="mt-0.5 text-[13px] font-semibold tabular-nums">{current.quantity.toLocaleString()}</dd>
            </div>

            <div className="min-w-0">
              <dt className="text-[10px] font-bold uppercase tracking-wider text-white/50">Amount Paid</dt>
              <dd className="mt-0.5 text-[13px] font-semibold tabular-nums">{naira(current.amount)}</dd>
            </div>

            <div className="min-w-0">
              <dt className="text-[10px] font-bold uppercase tracking-wider text-white/50">Status</dt>
              <dd className="mt-1">
                <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold ${meta.badge}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} aria-hidden="true" />
                  {meta.label}
                </span>
              </dd>
            </div>

            <div className="min-w-0">
              <dt className="text-[10px] font-bold uppercase tracking-wider text-white/50">Date</dt>
              <dd className="mt-0.5 text-[12px] leading-snug text-white/90">
                {new Date(current.date).toLocaleString([], {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </dd>
            </div>
          </dl>

          {/* Thin line that shows the time left before the card closes. */}
          <span
            aria-hidden="true"
            className="popup-life block h-0.5 w-full origin-left bg-primary"
            style={{ animationDuration: `${LIFETIME}ms` }}
          />
        </div>
      )}
    </OrderPopupContext.Provider>
  );
}
