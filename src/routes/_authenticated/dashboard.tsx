import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getPlatformOrderCount } from "@/lib/stats.functions";
import { getMyDashboard } from "@/lib/customer-orders.functions";
import { statusMeta } from "@/lib/order-status";
import { LoyaltyCard } from "@/components/loyalty/LoyaltyCard";
import { useCurrency } from "@/components/CurrencyProvider";
import { paystackPaymentStatusLabel } from "@/lib/paystack/paystack-rules";
import { walletFundingFromTransaction, type WalletFundingDetails } from "@/lib/wallet-funding";
import { Wallet, ShoppingBag, CheckCircle2, Clock, ArrowRight, Activity, LifeBuoy } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard | AuraBoost" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { user } = Route.useRouteContext();
  const { format } = useCurrency();
  const qc = useQueryClient();
  const countFn = useServerFn(getPlatformOrderCount);
  const dashboardFn = useServerFn(getMyDashboard);

  const { data: liveCount } = useQuery({
    queryKey: ["platformOrderCount"],
    queryFn: () => countFn({}),
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
  });

  const {
    data: stats,
    isLoading: statsLoading,
    isError: statsError,
    refetch: refetchStats,
  } = useQuery({
    queryKey: ["dashboardStats", user.id],
    // `orders` is server-only (no browser SELECT grant): read it through an
    // authenticated server function scoped to this user.
    queryFn: () => dashboardFn({}),
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });

  const [fundingNotice, setFundingNotice] = useState<WalletFundingDetails | null>(null);

  useEffect(() => {
    const channel = supabase
      .channel("dashboard-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => {
        qc.invalidateQueries({ queryKey: ["platformOrderCount"] });
        qc.invalidateQueries({ queryKey: ["dashboardStats", user.id] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [qc, user.id]);

  // Live wallet updates: a verified Paystack webhook credits the wallet and
  // this refreshes the balance, recent activity and success notice at once.
  useEffect(() => {
    const invalidateWallet = () => {
      qc.invalidateQueries({ queryKey: ["dashboardStats", user.id] });
      qc.invalidateQueries({ queryKey: ["wallet", user.id] });
      qc.invalidateQueries({ queryKey: ["transactions", user.id] });
    };
    const channel = supabase
      .channel(`dashboard-wallet-${user.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "transactions", filter: `user_id=eq.${user.id}` },
        (payload) => {
          invalidateWallet();
          const details = walletFundingFromTransaction(payload.new as any);
          if (details) {
            setFundingNotice(details);
            toast.success("Wallet funded successfully");
          }
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "wallets", filter: `user_id=eq.${user.id}` },
        invalidateWallet,
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [qc, user.id]);

  const lastOrder: any = stats?.recent?.[0] ?? null;
  // Use an explicit ready state so the dashboard never shows a false ₦0.00 or
  // an empty-history message before the real data arrives.
  const statsReady = Boolean(stats) && !statsLoading && !statsError;
  const balanceValue = statsReady ? Number(stats?.balance ?? 0) : null;
  const totalOrders = statsReady ? Number(stats?.totalOrders ?? 0) : 0;
  const balanceText = statsReady ? format(balanceValue ?? 0) : statsLoading ? "Loading…" : "—";
  const ordersText = statsReady ? totalOrders.toLocaleString() : statsLoading ? "…" : "—";
  const completedText = statsReady ? String(stats?.completed ?? 0) : statsLoading ? "…" : "—";
  const pendingText = statsReady ? String(stats?.pending ?? 0) : statsLoading ? "…" : "—";

  return (
    <div className="space-y-5 sm:space-y-8 animate-float-up">
      <div>
        <h1 className="text-xl font-black sm:text-3xl">Welcome back</h1>
        <p className="mt-1 text-sm text-muted-foreground sm:text-base">Here's an overview of your account.</p>
      </div>

      {statsError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm">
          <span>We could not load your account information right now.</span>
          <button type="button" onClick={() => void refetchStats()} className="font-bold underline underline-offset-2">
            Try again
          </button>
        </div>
      )}

      {fundingNotice && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200 sm:rounded-3xl"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <p className="font-bold">Wallet funded successfully</p>
                <button
                  type="button"
                  onClick={() => setFundingNotice(null)}
                  className="text-xs font-bold underline underline-offset-2"
                >
                  Dismiss
                </button>
              </div>
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider opacity-75">Amount received</dt>
                  <dd className="font-black">{format(fundingNotice.amount, "NGN")}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider opacity-75">Transaction status</dt>
                  <dd className="font-semibold">Successful</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold uppercase tracking-wider opacity-75">Transaction reference</dt>
                  <dd className="break-all font-semibold">{fundingNotice.reference}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider opacity-75">Date and time</dt>
                  <dd className="font-semibold">{new Date(fundingNotice.paidAt).toLocaleString()}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 sm:rounded-3xl sm:p-5">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-light text-primary-dark sm:h-11 sm:w-11 sm:rounded-2xl">
            <Activity className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
          </span>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground sm:text-xs">Total orders placed</div>
            <div className="text-2xl font-black tabular-nums sm:text-3xl">{(liveCount?.count ?? 0).toLocaleString()}</div>
          </div>
        </div>
        {(liveCount?.count ?? 0) > 0 ? (
          <span className="inline-flex items-center gap-2 text-[11px] font-bold text-emerald-700 sm:text-xs dark:text-emerald-300">
            <span className="relative flex h-2 w-2 sm:h-2.5 sm:w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75 motion-reduce:hidden" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500 sm:h-2.5 sm:w-2.5" />
            </span>
            Live count
          </span>
        ) : (
          <span className="text-[11px] text-muted-foreground sm:text-xs">Updates as orders arrive</span>
        )}
      </div>

      <div className="rounded-2xl border border-primary-soft bg-primary-light p-4 text-foreground sm:rounded-3xl sm:p-6">
        <div className="text-[10px] font-bold uppercase tracking-wider text-primary-dark sm:text-xs">Account summary</div>
        {statsLoading ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-3 sm:gap-4" aria-label="Loading account summary">
            <div className="h-14 animate-pulse rounded-xl bg-card/60" />
            <div className="h-14 animate-pulse rounded-xl bg-card/60" />
            <div className="h-14 animate-pulse rounded-xl bg-card/60" />
          </div>
        ) : statsError ? (
          <p className="mt-2 text-sm">Account details will appear after the connection is restored.</p>
        ) : lastOrder ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-3 sm:gap-4">
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:text-[11px]">Last service ordered</div>
              <div className="break-words text-sm font-bold leading-snug sm:text-base">
                {lastOrder.services?.platform} · {lastOrder.services?.name}
              </div>
              <div className="text-xs text-muted-foreground">Qty {Number(lastOrder.quantity).toLocaleString()}</div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:text-[11px]">Amount deducted</div>
              <div className="break-words text-lg font-black tabular-nums sm:text-xl">−{format(Number(lastOrder.price))}</div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:text-[11px]">Remaining balance</div>
              <div className="break-words text-lg font-black tabular-nums sm:text-xl">{format(balanceValue ?? 0)}</div>
            </div>
          </div>
        ) : (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm">No purchases yet. Your balance is {format(balanceValue ?? 0)}.</p>
            <Link to="/services" className="inline-flex min-h-11 items-center text-sm font-bold text-primary-dark underline">
              Place your first order
            </Link>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Wallet balance" value={balanceText} icon={Wallet} color="var(--primary)" />
        <StatCard label="Total orders" value={ordersText} icon={ShoppingBag} color="var(--primary)" />
        <StatCard label="Completed" value={completedText} icon={CheckCircle2} color="#059669" />
        <StatCard label="In progress" value={pendingText} icon={Clock} color="#b45309" />
      </div>

      <LoyaltyCard userId={user.id} />

      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        <Link to="/services" className="card-hover rounded-2xl bg-primary p-4 text-primary-foreground shadow-lg shadow-primary/25 sm:rounded-3xl sm:p-6">
          <div className="text-[10px] font-bold uppercase tracking-wider opacity-90 sm:text-xs">New order</div>
          <div className="mt-1 text-lg font-black sm:text-xl">Browse services</div>
          <p className="mt-1.5 text-sm opacity-90">Pick a platform, paste your link, choose a quantity.</p>
          <div className="mt-3 inline-flex items-center gap-1 text-sm font-bold">Start ordering <ArrowRight className="h-4 w-4" aria-hidden="true" /></div>
        </Link>
        <Link to="/wallet" className="card-hover rounded-2xl border border-border bg-card p-4 sm:rounded-3xl sm:p-6">
          <div className="text-[10px] font-bold uppercase tracking-wider text-primary-dark sm:text-xs">Wallet</div>
          <div className="mt-1 text-lg font-black sm:text-xl">Check balance and history</div>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Add funds with Paystack, then check your balance and transaction history.
          </p>
          <div className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-primary-dark">Open wallet <ArrowRight className="h-4 w-4" aria-hidden="true" /></div>
        </Link>
      </div>

      <div className="rounded-2xl border border-border bg-card sm:rounded-3xl">
        <div className="flex items-center justify-between gap-2 border-b border-border p-4 sm:p-5">
          <h2 className="text-sm font-bold sm:text-base">Recent wallet activity</h2>
          <Link to="/wallet" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-dark">Open wallet</Link>
        </div>
        {statsLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-secondary" />)}
          </div>
        ) : statsError ? (
          <div className="p-6 text-center text-sm text-muted-foreground">Wallet activity is unavailable right now.</div>
        ) : stats?.recentTransactions?.length ? (
          <div className="divide-y divide-border">
            {stats.recentTransactions.map((t: any) => {
              const credit = t.type === "credit";
              return (
                <div key={t.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 p-3.5 sm:p-5">
                  <div className="min-w-0">
                    <div className="break-words text-sm font-bold leading-snug">
                      {t.description || (credit ? "Wallet credit" : "Wallet charge")}
                    </div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {new Date(t.created_at).toLocaleString()}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`whitespace-nowrap text-sm font-black tabular-nums ${credit ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300"}`}>
                      {credit ? "+" : "−"}{format(Math.abs(Number(t.amount ?? 0)), "NGN")}
                    </div>
                    <span className="mt-1 inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      {paystackPaymentStatusLabel("success")}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-6 text-center text-sm text-muted-foreground">No wallet activity yet.</div>
        )}
      </div>

      <div className="rounded-2xl border border-border bg-card sm:rounded-3xl">
        <div className="flex items-center justify-between gap-2 border-b border-border p-4 sm:p-5">
          <h2 className="text-sm font-bold sm:text-base">Recent orders</h2>
          <Link to="/orders" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-dark">View all</Link>
        </div>
        {statsLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-secondary" />)}
          </div>
        ) : statsError ? (
          <div className="p-6 text-center text-sm text-muted-foreground">Orders are unavailable right now.</div>
        ) : stats?.recent.length ? (
          <div className="divide-y divide-border">
            {stats.recent.map((o: any) => (
              <div key={o.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 p-3.5 sm:p-5">
                <div className="min-w-0">
                  <div className="break-words text-sm font-bold leading-snug">
                    {o.services?.platform} · {o.services?.name} × {o.quantity}
                  </div>
                  <div className="mt-0.5 break-all text-xs text-muted-foreground">{o.link}</div>
                </div>
                <div className="text-right">
                  <div className="whitespace-nowrap text-sm font-black tabular-nums text-primary-dark sm:text-base">{format(Number(o.price))}</div>
                  <StatusBadge status={o.status} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 text-center text-sm text-muted-foreground">
            No orders yet. <Link to="/services" className="inline-flex min-h-11 items-center font-bold text-primary-dark">Place your first order</Link>.
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-bold"><LifeBuoy className="h-4 w-4 text-primary" aria-hidden="true" /> Need help with an order?</p>
          <p className="mt-1 text-sm text-muted-foreground">Open a ticket and keep the whole conversation in your account.</p>
        </div>
        <Link to="/tickets" className="btn-secondary h-11 px-4 text-sm">Open support tickets</Link>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon: Icon, color }: { label: string; value: string; icon: any; color: string }) {
  return (
    <div className="card-hover rounded-2xl border border-border bg-card p-3.5 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[10px] font-bold uppercase leading-tight tracking-wider text-muted-foreground sm:text-xs">{label}</div>
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg sm:h-9 sm:w-9 sm:rounded-xl" style={{ background: "var(--primary-light)", color }}>
          <Icon className="h-4 w-4" aria-hidden="true" />
        </div>
      </div>
      <div className="mt-2 break-words text-lg font-black tabular-nums sm:mt-3 sm:text-2xl">{value}</div>
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const meta = statusMeta(status);
  return (
    <span className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badge}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} aria-hidden="true" />
      {meta.label}
    </span>
  );
}
