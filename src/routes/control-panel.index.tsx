import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getDashboardStats } from "@/lib/admin/admin.functions";
import { listProviders, getLiveProviderBalances, refreshProviderBalance as refreshOne } from "@/lib/providers/providers.functions";
import { RefreshCw, TrendingUp, TrendingDown, DollarSign, Users, ShoppingCart, AlertTriangle, Loader2, Plug } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { toast } from "sonner";
import { ProviderBadge } from "@/components/ProviderBadge";
import { ExchangeRateMonitor } from "@/components/ExchangeRateMonitor";
import { Link } from "@tanstack/react-router";

export const Route = createFileRoute("/control-panel/")({
  head: () => ({ meta: [{ title: "Admin Dashboard" }, { name: "robots", content: "noindex" }] }),
  component: AdminDashboard,
});

const money = (n: number) => `₦${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function AdminDashboard() {
  const stats = useServerFn(getDashboardStats);
  const list = useServerFn(listProviders);
  const { data, isLoading } = useQuery({ queryKey: ["admin-stats"], queryFn: () => stats({}) });
  const providers = useQuery({ queryKey: ["providers-dashboard"], queryFn: () => list({}) });
  const liveBalances = useServerFn(getLiveProviderBalances);
  const live = useQuery({
    queryKey: ["providers-live-balance"],
    queryFn: () => liveBalances({}),
    // Ask the supplier every second. Slow down to 3s while a request is failing;
    // polling keeps retrying by itself, so no manual refresh is needed.
    refetchInterval: (query) => {
      const failing = query.state.status === "error" || !!query.state.data?.providers?.some((p: any) => p.error);
      return failing ? 3000 : 1000;
    },
    refetchIntervalInBackground: true,
    staleTime: 0,
    gcTime: 0,
    retry: 1,
  });

  if (isLoading || !data) return <div className="flex items-center gap-2 text-slate-400"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>;

  const { totals, statusBreakdown, topByRevenue, topByVolume, newUsers, series } = data;
  const liveByCode = new Map<string, any>((live.data?.providers ?? []).map((p: any) => [p.code, p]));
  const providerRows = ((providers.data ?? []) as any[]).map((p) => {
    const l = liveByCode.get(p.code);
    if (!l) return p;
    return l.balance != null
      ? { ...p, balance: l.balance, balance_currency: l.currency ?? p.balance_currency, balance_updated_at: l.balance_updated_at, live_error: null }
      : { ...p, live_error: l.error };
  });
  // Balances come from the providers table only. With no provider connected there is
  // nothing to warn about — an empty panel is a setup state, not a low-balance alert.
  const lowProviders = providerRows.filter(
    (p) => p.is_active && p.balance != null && p.low_balance_threshold != null && Number(p.balance) < Number(p.low_balance_threshold),
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
      </div>

      {providerRows.length === 0 && (
        <div className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-900 p-4">
          <Plug className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div className="min-w-0">
            <div className="font-medium text-slate-100">No SMM provider connected yet</div>
            <div className="text-sm text-slate-400">
              Customers cannot order until you connect a provider and publish its services.{" "}
              <Link to="/control-panel/providers" className="font-medium text-primary hover:underline">Add a provider →</Link>
            </div>
          </div>
        </div>
      )}

      {lowProviders.map((p) => (
        <div key={p.id} className="flex items-start gap-3 rounded-lg border border-amber-800/60 bg-amber-950/40 p-4">
          <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-500" />
          <div>
            <div className="font-medium text-amber-200">{p.name} balance is low</div>
            <div className="text-sm text-amber-300/80">
              {Number(p.balance)} {p.balance_currency ?? ""} is below the {Number(p.low_balance_threshold)}{" "}
              {p.balance_currency ?? ""} threshold. Top up soon or orders will fail.
            </div>
          </div>
        </div>
      ))}

      <ProvidersRow rows={providerRows} loading={providers.isLoading} onRefresh={() => providers.refetch()} />

      <ExchangeRateMonitor />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SignupsCard newUsers={newUsers} />
        <StatusCard breakdown={statusBreakdown} />
        <TotalOrdersCard totals={totals} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <PeriodCard label="Today" data={totals.today} />
        <PeriodCard label="This week" data={totals.week} />
        <PeriodCard label="This month" data={totals.month} />
        <PeriodCard label="All time" data={totals.all} />
      </div>

      <Card title="Revenue · Cost · Profit (last 30 days)">
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={series} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
              <XAxis dataKey="date" stroke="#64748b" fontSize={10} tickFormatter={(v) => v.slice(5)} />
              <YAxis stroke="#64748b" fontSize={10} tickFormatter={(v) => `₦${(v / 1000).toFixed(0)}k`} />
              <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 6 }} formatter={(v: any) => money(Number(v))} />
              <Line type="monotone" dataKey="revenue" stroke="#22c55e" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="cost" stroke="#f59e0b" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="profit" stroke="#ff6a00" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Top services by revenue">
          <TopTable rows={topByRevenue} valueLabel="Revenue" format={money} field="revenue" />
        </Card>
        <Card title="Top services by volume">
          <TopTable rows={topByVolume} valueLabel="Orders" format={(v) => String(v)} field="volume" />
        </Card>
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
      <div className="text-sm font-medium text-slate-300 mb-3">{title}</div>
      {children}
    </div>
  );
}

function SignupsCard({ newUsers }: { newUsers: any }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
      <div className="text-xs text-slate-500 uppercase tracking-wide flex items-center gap-1"><Users className="h-3 w-3" /> Signups</div>
      <div className="text-2xl font-semibold mt-2">{newUsers.all}</div>
      <div className="text-xs text-slate-500 mt-1">+{newUsers.today} today · +{newUsers.week} wk · +{newUsers.month} mo</div>
    </div>
  );
}

function StatusCard({ breakdown }: { breakdown: Record<string, number> }) {
  const entries = Object.entries(breakdown);
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
      <div className="text-xs text-slate-500 uppercase tracking-wide flex items-center gap-1"><ShoppingCart className="h-3 w-3" /> Orders by status</div>
      <div className="mt-2 space-y-1">
        {entries.length === 0 && <div className="text-sm text-slate-500">No orders yet</div>}
        {entries.map(([k, v]) => (
          <div key={k} className="flex justify-between text-sm">
            <span className="text-slate-400 capitalize">{k}</span>
            <span className="font-medium">{v}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function TotalOrdersCard({ totals }: { totals: any }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
      <div className="text-xs text-slate-500 uppercase tracking-wide flex items-center gap-1"><DollarSign className="h-3 w-3" /> All-time recognised sales</div>
      <div className="text-2xl font-semibold mt-2">{money(totals.all.revenue)}</div>
      <div className="text-xs text-slate-500 mt-1">
        Order profit after supplier cost: {money(totals.all.grossProfit ?? totals.all.revenue - totals.all.cost)}<br />
        Net after deposit fees: {money(totals.all.profit ?? totals.all.revenue - totals.all.cost - (totals.all.fee ?? 0))}
      </div>
      {totals.all.excludedValue > 0 && (
        <div className="text-[11px] text-amber-300/80 mt-1">Excluded from sales: {money(totals.all.excludedValue)} (pending, cancelled, failed, fully refunded)</div>
      )}
    </div>
  );
}

function PeriodCard({ label, data }: { label: string; data: any }) {
  const profit = Number(data.profit ?? data.revenue - data.cost);
  const grossProfit = Number(data.grossProfit ?? data.revenue - data.cost);
  const margin = data.revenue > 0 ? (profit / data.revenue) * 100 : 0;
  const positive = profit >= 0;
  const fee = Number(data.fee ?? 0);
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
      <div className="text-xs text-slate-500 uppercase tracking-wide">{label}</div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1 mt-3 text-sm">
        <div className="text-slate-500">Recognised sales</div><div className="text-right">{money(data.revenue)}</div>
        <div className="text-slate-500">Supplier cost</div><div className="text-right text-amber-400">{money(data.cost)}</div>
        <div className="text-slate-500">Order profit</div><div className="text-right text-slate-200">{money(grossProfit)}</div>
        <div className="text-slate-500">Paystack fee (1.5%)</div><div className="text-right text-slate-400">{money(fee)}</div>
        <div className="text-slate-500">Net after fees</div>
        <div className={`text-right font-medium flex items-center justify-end gap-1 ${positive ? "text-emerald-400" : "text-red-400"}`}>
          {positive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
          {money(profit)}
        </div>
        <div className="text-slate-500">Margin</div><div className="text-right text-slate-300">{margin.toFixed(1)}%</div>
        <div className="text-slate-500">Orders</div><div className="text-right">{data.count} ({data.recognisedCount ?? 0} recognised)</div>
      </div>
    </div>
  );
}

function TopTable({ rows, valueLabel, format, field }: { rows: any[]; valueLabel: string; format: (n: number) => string; field: string }) {
  if (rows.length === 0) return <div className="text-sm text-slate-500">No data</div>;
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-xs text-slate-500 uppercase">
          <th className="text-left py-1">Service</th>
          <th className="text-right py-1">{valueLabel}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="border-t border-slate-800">
            <td className="py-2 text-slate-300">{r.name}</td>
            <td className="py-2 text-right">{format(r[field])}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ProvidersRow({ rows, loading, onRefresh }: { rows: any[]; loading: boolean; onRefresh: () => void }) {
  const refresh = useServerFn(refreshOne);
  const mut = useMutation({
    mutationFn: (code: string) => refresh({ data: { code } }),
    onSuccess: (_r, code) => { toast.success(`${code} balance refreshed`); onRefresh(); },
    onError: (e: any) => toast.error(e.message),
  });

  if (loading) return null;
  if (rows.length === 0) return null;
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {rows.map((p: any) => {
        const low = p.balance != null && Number(p.balance) < Number(p.low_balance_threshold ?? 0);
        return (
          <div key={p.id} className="min-w-0 bg-slate-900 border border-slate-800 rounded-lg p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <ProviderBadge provider={p.code} />
                <span className={`text-xs px-2 py-0.5 rounded ${p.is_active ? "bg-emerald-950 text-emerald-300" : "bg-slate-800 text-slate-400"}`}>{p.is_active ? "active" : "disabled"}</span>
                {!p.has_api_key && <span className="text-xs px-2 py-0.5 rounded bg-red-950 text-red-300">no API key</span>}
              </div>
              <button onClick={() => mut.mutate(p.code)} disabled={mut.isPending && mut.variables === p.code}
                className="inline-flex shrink-0 items-center gap-1 text-xs text-slate-400 hover:text-slate-100">
                {mut.isPending && mut.variables === p.code ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />} refresh
              </button>
            </div>
            <div className="mt-3 text-2xl font-semibold">
              {p.balance != null ? Number(p.balance).toFixed(2) : "—"} <span className="text-sm text-slate-500">{p.balance_currency || ""}</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {p.balance_updated_at ? `Live · updated ${new Date(p.balance_updated_at).toLocaleTimeString()}` : "Waiting for live balance…"}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {p.service_count ?? 0} services synced · {p.product_count ?? 0} products mapped
            </div>
            {low && <div className="text-xs text-amber-400 mt-1 flex items-center gap-1"><AlertTriangle className="h-3 w-3" /> Below low-balance threshold ({Number(p.low_balance_threshold ?? 0).toFixed(2)})</div>}
            {p.live_error && <div className="text-xs text-red-400 mt-1">Balance refresh failed: {p.live_error}. Retrying automatically.</div>}
            {p.last_error && !p.live_error && <div className="text-xs text-red-400 mt-1">{p.last_error}</div>}
          </div>
        );
      })}
    </div>
  );
}
