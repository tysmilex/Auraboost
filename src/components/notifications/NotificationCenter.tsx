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
import { useNavigate } from "@tanstack/react-router";
import { Bell, CheckCheck, PackageCheck, X } from "lucide-react";
import { listMyOrders } from "@/lib/customer-orders.functions";
import { statusMeta } from "@/lib/order-status";

/**
 * Order notifications.
 *
 * Two real sources:
 *  - A successful order submission pushes a notification at once.
 *  - A status change on any of the customer's orders becomes a notification the
 *    next time the order list is read.
 *
 * Nothing is invented: every notification names a real order id.
 */

type AppNotification = {
  id: string;
  title: string;
  message: string;
  orderId?: string;
  createdAt: string;
  read: boolean;
};

type PlacedOrder = {
  orderId: string;
  service: string;
  quantity: number;
  amount: number;
  status: string;
};

type NotificationContextValue = {
  notifications: AppNotification[];
  unread: number;
  markAllRead: () => void;
  dismiss: (id: string) => void;
  notifyOrderPlaced: (order: PlacedOrder) => void;
};

const NotificationContext = createContext<NotificationContextValue | null>(null);

export function useNotifications(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    return {
      notifications: [],
      unread: 0,
      markAllRead: () => {},
      dismiss: () => {},
      notifyOrderPlaced: () => {},
    };
  }
  return ctx;
}

const MAX_ITEMS = 25;

function storageKey(userId: string) {
  return `auraboost.notifications.v1.${userId}`;
}

function naira(amount: number) {
  return `₦${Number(amount || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function readStore(userId: string): { notifications: AppNotification[]; seen: Record<string, string> } {
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (!raw) return { notifications: [], seen: {} };
    const parsed = JSON.parse(raw) as { notifications?: AppNotification[]; seen?: Record<string, string> };
    return {
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      seen: parsed.seen && typeof parsed.seen === "object" ? parsed.seen : {},
    };
  } catch {
    return { notifications: [], seen: {} };
  }
}

export function NotificationProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const listOrders = useServerFn(listMyOrders);
  const navigate = useNavigate();

  const initial = useRef(readStore(userId));
  const [notifications, setNotifications] = useState<AppNotification[]>(initial.current.notifications);
  const seen = useRef<Record<string, string>>(initial.current.seen);
  const [popup, setPopup] = useState<AppNotification | null>(null);
  const popupTimer = useRef<number | null>(null);

  // The order list is shared with the Orders page, so this costs no extra read.
  const { data } = useQuery({
    queryKey: ["orders", userId],
    queryFn: async () => (await listOrders({})).orders,
    staleTime: 20_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  // Save to this browser so a reload keeps the feed.
  useEffect(() => {
    try {
      window.localStorage.setItem(
        storageKey(userId),
        JSON.stringify({ notifications: notifications.slice(0, MAX_ITEMS), seen: seen.current }),
      );
    } catch {
      /* private mode: the feed lasts for this visit only */
    }
  }, [notifications, userId]);

  // A real status change becomes a notification.
  useEffect(() => {
    const orders = (data ?? []) as any[];
    if (!orders.length) return;
    const fresh: AppNotification[] = [];
    for (const order of orders) {
      const previous = seen.current[String(order.id)];
      const current = String(order.status ?? "");
      if (previous && previous !== current) {
        const meta = statusMeta(current);
        fresh.push({
          id: `status:${order.id}:${current}`,
          title: `Order #${String(order.id).slice(0, 8)} is now ${meta.label}`,
          message: `${order.services?.platform ?? ""} · ${order.services?.name ?? "Service"} · Qty ${Number(
            order.quantity ?? 0,
          ).toLocaleString()}`,
          orderId: String(order.id),
          createdAt: new Date().toISOString(),
          read: false,
        });
      }
      seen.current[String(order.id)] = current;
    }
    if (!fresh.length) return;
    setNotifications((list) => {
      const known = new Set(list.map((item) => item.id));
      const add = fresh.filter((item) => !known.has(item.id));
      return add.length ? [...add, ...list].slice(0, MAX_ITEMS) : list;
    });
  }, [data]);

  const dismissPopup = useCallback(() => {
    if (popupTimer.current) window.clearTimeout(popupTimer.current);
    setPopup(null);
  }, []);

  const notifyOrderPlaced = useCallback(
    (order: PlacedOrder) => {
      const meta = statusMeta(order.status);
      const item: AppNotification = {
        id: `placed:${order.orderId}`,
        title: "Order Placed Successfully!",
        message: `${order.service} · Qty ${order.quantity.toLocaleString()} · ${naira(order.amount)} · ${meta.label}`,
        orderId: order.orderId,
        createdAt: new Date().toISOString(),
        read: false,
      };
      setNotifications((list) => [item, ...list.filter((entry) => entry.id !== item.id)].slice(0, MAX_ITEMS));
      setPopup(item);
      if (popupTimer.current) window.clearTimeout(popupTimer.current);
      popupTimer.current = window.setTimeout(() => setPopup(null), 12_000);
    },
    [],
  );

  useEffect(() => () => {
    if (popupTimer.current) window.clearTimeout(popupTimer.current);
  }, []);

  const markAllRead = useCallback(() => {
    setNotifications((list) => list.map((item) => (item.read ? item : { ...item, read: true })));
  }, []);

  const dismiss = useCallback((id: string) => {
    setNotifications((list) => list.filter((item) => item.id !== id));
  }, []);

  const unread = useMemo(() => notifications.filter((item) => !item.read).length, [notifications]);

  const value = useMemo<NotificationContextValue>(
    () => ({ notifications, unread, markAllRead, dismiss, notifyOrderPlaced }),
    [notifications, unread, markAllRead, dismiss, notifyOrderPlaced],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
      {popup && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-3 top-[4.75rem] z-[70] w-[min(23rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-emerald-200 bg-card shadow-2xl shadow-black/20 animate-float-up sm:right-6 sm:top-20 dark:border-emerald-900"
        >
          <div className="flex items-start gap-3 p-4">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              <PackageCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">{popup.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{popup.message}</p>
              <div className="mt-2 flex items-center gap-3">
                {popup.orderId && (
                  <button
                    type="button"
                    onClick={() => {
                      dismissPopup();
                      navigate({ to: "/orders", search: { order: popup.orderId } as any });
                    }}
                    className="text-xs font-bold text-primary-dark underline-offset-2 hover:underline"
                  >
                    View order
                  </button>
                )}
                <button
                  type="button"
                  onClick={dismissPopup}
                  className="text-xs font-semibold text-muted-foreground hover:text-foreground"
                >
                  Dismiss
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissPopup}
              aria-label="Close notification"
              className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-secondary"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </NotificationContext.Provider>
  );
}

/** Header bell with the recent order notifications. */
export function NotificationBell() {
  const { notifications, unread, markAllRead, dismiss } = useNotifications();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative shrink-0" ref={wrapRef}>
      <button
        type="button"
        onClick={() => {
          setOpen((value) => !value);
        }}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        className="relative grid h-9 w-9 place-items-center rounded-full border border-border transition-colors hover:bg-secondary sm:h-10 sm:w-10"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-50 w-[min(22rem,calc(100vw-1rem))] overflow-hidden rounded-2xl border border-border bg-popover shadow-2xl sm:top-12">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <p className="text-sm font-bold">Notifications</p>
            {unread > 0 ? (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
              >
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </button>
            ) : (
              <span className="text-[11px] text-muted-foreground">All read</span>
            )}
          </div>

          <ul className="max-h-[22rem] divide-y divide-border overflow-y-auto">
            {notifications.length === 0 ? (
              <li className="px-4 py-8 text-center text-sm text-muted-foreground">
                No notifications yet. Order updates appear here.
              </li>
            ) : (
              notifications.map((item) => (
                <li key={item.id} className={item.read ? "bg-card" : "bg-primary-light/50"}>
                  <div className="flex items-start gap-3 px-4 py-3">
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.read ? "bg-border" : "bg-primary"}`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold leading-snug">{item.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">{item.message}</p>
                      <div className="mt-1.5 flex items-center gap-3">
                        <span className="text-[10px] text-muted-foreground">
                          {new Date(item.createdAt).toLocaleString()}
                        </span>
                        {item.orderId && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpen(false);
                              navigate({ to: "/orders", search: { order: item.orderId } as any });
                            }}
                            className="text-[11px] font-bold text-primary-dark hover:underline"
                          >
                            View order
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => dismiss(item.id)}
                          className="ml-auto text-[10px] text-muted-foreground hover:text-foreground"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
