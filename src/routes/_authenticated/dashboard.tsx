import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getPlatformOrderCount } from "@/lib/stats.functions";
import { Wallet, ShoppingBag, CheckCircle2, Clock, ArrowRight, Activity } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — AuraBoost" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const countFn = useServerFn(getPlatformOrderCount);

  const { data: liveCount } = useQuery({
    queryKey: ["platformOrderCount"],
    queryFn: () => countFn({}),
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
  });

  const { data: stats } = useQuery({
    queryKey: ["dashboardStats", user.id],
    queryFn: async () => {
      const [wallet, orders, recent] = await Promise.all([
        supabase.from("wallets").select("balance").eq("user_id", user.id).maybeSingle(),
        supabase.from("orders").select("status").eq("user_id", user.id),
        supabase.from("orders").select("id, link, quantity, price, status, created_at, services(platform, name)")
          .eq("user_id", user.id).order("created_at", { ascending: false }).limit(5),
      ]);
      const all = orders.data ?? [];
      return {
        balance: Number(wallet.data?.balance ?? 0),
        totalOrders: all.length,
        completed: all.filter((o) => o.status === "completed").length,
        pending: all.filter((o) => o.status === "pending" || o.status === "processing").length,
        recent: recent.data ?? [],
      };
    },
  });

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

  const lastOrder: any = stats?.recent?.[0] ?? null;

  return (
    <div className="space-y-5 sm:space-y-8 animate-float-up">
      <div>
        <h1 className="text-xl font-black sm:text-3xl">Welcome back 👋</h1>
        <p className="mt-1 text-sm text-muted-foreground sm:text-base">Here's an overview of your account.</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 sm:rounded-3xl sm:p-5">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#FF6A00]/10 text-[#B34700] sm:h-11 sm:w-11 sm:rounded-2xl">
            <Activity className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground sm:text-xs">Total orders placed</div>
            <div className="text-2xl font-black tabular-nums sm:text-3xl">{(liveCount?.count ?? 0).toLocaleString()}</div>
          </div>
        </div>
        <span className="inline-flex items-center gap-2 text-[11px] font-bold text-emerald-600 sm:text-xs">
          <span className="relative flex h-2 w-2 sm:h-2.5 sm:w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500 sm:h-2.5 sm:w-2.5" />
          </span>
          Live
        </span>
      </div>

      <div className="rounded-2xl border border-primary-soft bg-primary-light p-4 text-foreground sm:rounded-3xl sm:p-6">
        <div className="text-[10px] font-bold uppercase tracking-wider text-primary-dark sm:text-xs">Account summary</div>
        {lastOrder ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-3 sm:gap-4">
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:text-[11px]">Last service ordered</div>
              <div className="truncate text-sm font-bold sm:text-base">{lastOrder.services?.platform} — {lastOrder.services?.name}</div>
              <div className="text-xs text-muted-foreground">Qty {Number(lastOrder.quantity).toLocaleString()}</div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:text-[11px]">Amount deducted</div>
              <div className="text-lg font-black sm:text-xl">−₦{Number(lastOrder.price).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:text-[11px]">Remaining balance</div>
              <div className="text-lg font-black sm:text-xl">₦{(stats?.balance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
            </div>
          </div>
        ) : (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm">No purchases yet — your balance is ₦{(stats?.balance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}.</p>
            <Link to="/services" className="text-sm font-bold underline">Place your first order</Link>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Wallet Balance" value={`₦${(stats?.balance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`} icon={Wallet} color="#FF6A00" />
        <StatCard label="Total Orders" value={String(stats?.totalOrders ?? 0)} icon={ShoppingBag} color="#3b82f6" />
        <StatCard label="Completed" value={String(stats?.completed ?? 0)} icon={CheckCircle2} color="#10b981" />
        <StatCard label="In Progress" value={String(stats?.pending ?? 0)} icon={Clock} color="#f59e0b" />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        <Link to="/services" className="card-hover rounded-2xl bg-[#FF6A00] p-4 text-white shadow-lg shadow-[#FF6A00]/30 sm:rounded-3xl sm:p-6">
          <div className="text-[10px] font-bold uppercase tracking-wider opacity-90 sm:text-xs">New order</div>
          <div className="mt-1 text-lg font-black sm:text-xl">Browse services</div>
          <p className="mt-1.5 text-sm opacity-90">Pick a platform, paste your link, choose a quantity.</p>
          <div className="mt-3 inline-flex items-center gap-1 text-sm font-bold">Start ordering <ArrowRight className="h-4 w-4" /></div>
        </Link>
        <Link to="/wallet" className="card-hover rounded-2xl border border-border bg-card p-4 sm:rounded-3xl sm:p-6">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#B34700] sm:text-xs">Fund wallet</div>
          <div className="mt-1 text-lg font-black sm:text-xl">Top up your balance</div>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Top up through Paystack when online funding is available, or ask support for help.
          </p>
          <div className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-[#B34700]">Add funds <ArrowRight className="h-4 w-4" /></div>
        </Link>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-border p-4 sm:p-5">
          <h2 className="text-sm font-bold sm:text-base">Recent orders</h2>
          <Link to="/orders" className="text-sm font-semibold text-[#B34700]">View all</Link>
        </div>
        {stats?.recent.length ? (
          <div className="divide-y divide-border">
            {stats.recent.map((o: any) => (
              <div key={o.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3.5 sm:p-5">
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold">{o.services?.platform} — {o.services?.name} × {o.quantity}</div>
                  <div className="truncate text-xs text-muted-foreground">{o.link}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-black text-[#B34700] sm:text-base">₦{Number(o.price).toLocaleString()}</div>
                  <StatusBadge status={o.status} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 text-center text-sm text-muted-foreground">No orders yet. <Link to="/services" className="font-bold text-[#B34700]">Place your first order</Link>.</div>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value, icon: Icon, color }: { label: string; value: string; icon: any; color: string }) {
  return (
    <div className="card-hover rounded-2xl border border-border bg-card p-3.5 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[10px] font-bold uppercase leading-tight tracking-wider text-muted-foreground sm:text-xs">{label}</div>
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg sm:h-9 sm:w-9 sm:rounded-xl" style={{ background: `${color}15`, color }}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="mt-2 text-lg font-black tabular-nums sm:mt-3 sm:text-2xl">{value}</div>
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending: "bg-amber-100 text-amber-700",
    processing: "bg-blue-100 text-blue-700",
    completed: "bg-emerald-100 text-emerald-700",
    cancelled: "bg-gray-100 text-gray-700",
    refunded: "bg-purple-100 text-purple-700",
    approved: "bg-emerald-100 text-emerald-700",
    rejected: "bg-red-100 text-red-700",
  };
  return <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${map[status] ?? "bg-gray-100"}`}>{status}</span>;
}
