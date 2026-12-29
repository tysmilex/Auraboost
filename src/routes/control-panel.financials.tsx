import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getFinancials } from "@/lib/admin/admin.functions";
import { paystackPaymentStatusLabel } from "@/lib/paystack/paystack-rules";
import { approveFunding, rejectFunding } from "@/lib/funding.functions";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Download, Check, X, Wallet, AlertTriangle } from "lucide-react";

export const Route = createFileRoute("/control-panel/financials")({
  head: () => ({ meta: [{ title: "Financials | Admin" }, { name: "robots", content: "noindex" }] }),
  component: FinancialsPage,
});

const money = (n: any) => `₦${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;

function csvDownload(name: string, rows: any[]) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csv = [headers.join(","), ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? "")).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `${name}.csv`; a.click();
  URL.revokeObjectURL(url);
}

function FinancialsPage() {
  const fn = useServerFn(getFinancials);
  const today = new Date().toISOString().slice(0, 10);
  const monthAgo = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const [from, setFrom] = useState(monthAgo);
  const [to, setTo] = useState(today);
  const { data, isLoading } = useQuery({
    queryKey: ["admin-financials", from, to],
    queryFn: () => fn({ data: { from: new Date(from).toISOString(), to: new Date(to + "T23:59:59").toISOString() } }),
  });

  if (isLoading || !data) return <div className="flex items-center gap-2 text-slate-400"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>;
  const profitChange = data.prevProfit === 0 ? 0 : ((data.profit - data.prevProfit) / Math.abs(data.prevProfit)) * 100;
  const summary = (data as any).summary as
    | {
        orderCount: number;
        recognisedCount: number;
        refundedAmount: number;
        excludedValue: number;
        unknownCostOrders: number;
        counts: Record<string, number>;
      }
    | undefined;
  const paystack = (data as any).paystack as
    | {
        totalVolume: number;
        successful: { count: number; amount: number };
        pending: { count: number; amount: number };
        failed: { count: number; amount: number };
        payments: any[];
      }
    | undefined;
  const payments = paystack?.payments ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-2xl font-semibold">Financials</h1>
        <div className="flex items-center gap-2">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="bg-slate-900 border border-slate-800 rounded px-2 py-1 text-sm" />
          <span className="text-slate-500">→</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="bg-slate-900 border border-slate-800 rounded px-2 py-1 text-sm" />
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
        <Kpi label="Recognised sales" value={money(data.revenue)} />
        <Kpi label="Supplier cost" value={money(data.cost)} tone="amber" />
        <Kpi label="Order profit (after supplier cost)" value={money(data.grossProfit)} tone={data.grossProfit >= 0 ? "green" : "red"} sub="Recognised sales - supplier cost" />
        <Kpi
          label="Paystack fees (1.5%)"
          value={money((data as any).paystackFee ?? 0)}
          sub="On successful wallet deposits · separate from the ₦5 rate adjustment"
        />
        <Kpi label="Net after deposit fees" value={money(data.profit)} tone={data.profit >= 0 ? "green" : "red"} sub={`Order profit - deposit fees · ${profitChange >= 0 ? "+" : ""}${profitChange.toFixed(1)}% vs prev period`} />
        <Kpi label="Margin" value={`${data.margin.toFixed(1)}%`} />
      </div>

      {summary && (
        <div className="rounded-lg border border-slate-800 bg-slate-900 p-4 space-y-2">
          <div className="text-sm font-medium text-slate-200">Sales recognition</div>
          <p className="text-xs text-slate-500">
            Only completed and delivered value counts as sales. Pending, processing, cancelled, failed and fully refunded orders count
            ₦0. Partial orders count only the delivered portion. Refunds stay visible in the ledger below.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
            <div><div className="text-slate-500">Recognised orders</div><div className="text-slate-100 font-medium">{summary.recognisedCount} of {summary.orderCount}</div></div>
            <div><div className="text-slate-500">Refunds recorded</div><div className="text-amber-300 font-medium">{money(summary.refundedAmount)}</div></div>
            <div><div className="text-slate-500">Not counted as sales</div><div className="text-slate-100 font-medium">{money(summary.excludedValue)}</div></div>
            <div><div className="text-slate-500">Missing supplier cost</div><div className={summary.unknownCostOrders ? "text-amber-300 font-medium" : "text-slate-100 font-medium"}>{summary.unknownCostOrders} order(s)</div></div>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 pt-2 text-[11px] text-slate-500 border-t border-slate-800">
            {[
              ["completed", "Completed"],
              ["partial", "Partial"],
              ["pending", "Pending"],
              ["processing", "Processing"],
              ["cancelled", "Cancelled"],
              ["failed", "Failed"],
              ["refunded", "Refunded"],
            ].map(([key, label]) => (
              <span key={key}>{label}: {summary.counts?.[key] ?? 0}</span>
            ))}
          </div>
          {summary.unknownCostOrders > 0 && (
            <p className="text-xs text-amber-300">
              {summary.unknownCostOrders} recognised order(s) have no saved supplier cost. Their sales are shown, but their profit is left out until the cost is recorded.
            </p>
          )}
        </div>
      )}

      {(((data as any).belowCostServices?.count ?? 0) > 0 || ((data as any).belowCostOrders?.length ?? 0) > 0) && (
        <div className="rounded-lg border border-amber-800/60 bg-amber-950/30 p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-medium text-amber-200">
            <AlertTriangle className="h-4 w-4" /> Below acquisition cost after applicable expenses
          </div>
          {((data as any).belowCostServices?.count ?? 0) > 0 && (
            <div>
              <div className="text-xs text-amber-300">
                {(data as any).belowCostServices.count} active service(s) would sell below supplier cost after the 1.5% Paystack fee.
              </div>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="text-amber-300/80">
                    <tr>
                      <th className="px-2 py-1 text-left">Service</th>
                      <th className="px-2 py-1 text-right">Selling / 1,000</th>
                      <th className="px-2 py-1 text-right">Cost / 1,000</th>
                      <th className="px-2 py-1 text-right">Shortfall</th>
                    </tr>
                  </thead>
                  <tbody>
                    {((data as any).belowCostServices.rows ?? []).map((s: any) => (
                      <tr key={s.id} className="border-t border-amber-900/50">
                        <td className="px-2 py-1 text-amber-100">{s.name} <span className="text-amber-400/70">({s.platform})</span></td>
                        <td className="px-2 py-1 text-right tabular-nums">{money(s.price_per_1k)}</td>
                        <td className="px-2 py-1 text-right tabular-nums">{money(s.cost_per_1k_ngn)}</td>
                        <td className="px-2 py-1 text-right tabular-nums text-red-300">{money(s.shortfall)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {((data as any).belowCostOrders?.length ?? 0) > 0 && (
            <div className="text-xs text-amber-300">
              {(data as any).belowCostOrders.length} order(s) in this period earned less than supplier cost after the allocated Paystack fee.
            </div>
          )}
        </div>
      )}

      {paystack && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            <Kpi label="Paystack volume" value={money(paystack.totalVolume)} tone="green" sub={`${paystack.successful.count} successful payment(s)`} />
            <Kpi label="Paystack pending" value={money(paystack.pending.amount)} tone="amber" sub={`${paystack.pending.count} waiting for payment`} />
            <Kpi label="Paystack failed" value={money(paystack.failed.amount)} tone="red" sub={`${paystack.failed.count} not credited`} />
            <Kpi label="Paystack payments" value={String(payments.length)} sub="Successful, pending and failed records" />
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-lg">
            <div className="flex flex-wrap items-center justify-between gap-2 p-4 border-b border-slate-800">
              <div>
                <div className="text-sm font-medium">Paystack payments ({payments.length})</div>
                <div className="text-xs text-slate-500">Each row uses the same Supabase records as the customer wallet. Latest 1000 records.</div>
              </div>
              <button onClick={() => csvDownload("paystack_payments", payments)} className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded text-xs"><Download className="h-3 w-3" /> Export CSV</button>
            </div>
            <div className="overflow-x-auto max-h-96">
              <table className="w-full text-sm">
                <thead className="bg-slate-950/50 text-xs uppercase text-slate-500 sticky top-0">
                  <tr>{["Payment date", "Customer", "Amount", "Reference", "Status", "Channel", "Wallet balance"].map((h) => <th key={h} className="text-left px-3 py-2">{h}</th>) }</tr>
                </thead>
                <tbody>
                  {payments.length === 0 && (
                    <tr><td colSpan={7} className="p-6 text-center text-slate-500">No Paystack payments yet.</td></tr>
                  )}
                  {payments.slice(0, 200).map((p: any) => {
                    const statusLabel = paystackPaymentStatusLabel(p.status);
                    const statusTone =
                      statusLabel === "Successful"
                        ? "bg-emerald-950 text-emerald-300"
                        : statusLabel === "Failed"
                          ? "bg-red-950 text-red-300"
                          : "bg-amber-950 text-amber-300";
                    return (
                      <tr key={p.id} className="border-t border-slate-800">
                        <td className="px-3 py-2 text-xs text-slate-500 whitespace-nowrap">{new Date(p.paid_at ?? p.created_at).toLocaleString()}</td>
                        <td className="px-3 py-2 text-xs text-slate-300 break-all">
                          <div>{p.customer_email}</div>
                          <div className="mt-0.5 font-mono text-[10px] text-slate-500">{p.user_id}</div>
                        </td>
                        <td className="px-3 py-2 font-medium whitespace-nowrap">{money(p.amount)}</td>
                        <td className="px-3 py-2 text-xs font-mono text-slate-400 break-all">{p.reference}</td>
                        <td className="px-3 py-2">
                          <span className={`text-xs px-2 py-0.5 rounded ${statusTone}`}>{statusLabel}</span>
                          {p.gateway_response && statusLabel === "Failed" && (
                            <div className="mt-0.5 text-[11px] text-slate-500 break-words">{p.gateway_response}</div>
                          )}
                        </td>
                        <td className="px-3 py-2 text-xs text-slate-400 capitalize">{p.channel ?? "—"}</td>
                        <td className="px-3 py-2 whitespace-nowrap">{money(p.wallet_balance)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <PendingDeposits />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
          <div className="text-sm font-medium mb-3">Revenue by payment method (approved fundings)</div>
          {Object.keys(data.byPaymentMethod).length === 0 && <div className="text-sm text-slate-500">No funding in range</div>}
          {Object.entries(data.byPaymentMethod).map(([m, v]: any) => (
            <div key={m} className="flex justify-between text-sm py-1 border-b border-slate-800">
              <span className="text-slate-400 capitalize">{m}</span><span>{money(v)}</span>
            </div>
          ))}
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
          <div className="text-sm font-medium mb-3">Cost by category</div>
          {Object.keys(data.byCategory).length === 0 && <div className="text-sm text-slate-500">No orders in range</div>}
          {Object.entries(data.byCategory).map(([p, v]: any) => (
            <div key={p} className="flex justify-between text-sm py-1 border-b border-slate-800">
              <span className="text-slate-400">{p}</span>
              <span className="text-amber-400">{money(v.cost)}</span>
              <span className="text-emerald-400">{money(v.revenue - v.cost)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-lg">
        <div className="flex items-center justify-between p-4 border-b border-slate-800">
          <div className="text-sm font-medium">Transactions ledger ({data.transactions.length})</div>
          <button onClick={() => csvDownload("transactions", data.transactions)} className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded text-xs"><Download className="h-3 w-3" /> Export CSV</button>
        </div>
        <div className="overflow-x-auto max-h-96">
          <table className="w-full text-sm">
            <thead className="bg-slate-950/50 text-xs uppercase text-slate-500 sticky top-0">
              <tr>{["Date", "Type", "Amount", "Description"].map((h) => <th key={h} className="text-left px-3 py-2">{h}</th>)}</tr>
            </thead>
            <tbody>
              {data.transactions.slice(0, 500).map((t: any) => (
                <tr key={t.id} className="border-t border-slate-800">
                  <td className="px-3 py-2 text-xs text-slate-500">{new Date(t.created_at).toLocaleString()}</td>
                  <td className="px-3 py-2"><span className={`text-xs px-2 py-0.5 rounded ${t.type === "credit" ? "bg-emerald-950 text-emerald-300" : "bg-red-950 text-red-300"}`}>{t.type}</span></td>
                  <td className="px-3 py-2 text-right">{money(t.amount)}</td>
                  <td className="px-3 py-2 text-slate-400">{t.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {data.webhookEvents.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-lg">
          <div className="flex items-center justify-between p-4 border-b border-slate-800">
            <div className="text-sm font-medium">Webhook events ({data.webhookEvents.length})</div>
            <button onClick={() => csvDownload("webhook_events", data.webhookEvents)} className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded text-xs"><Download className="h-3 w-3" /> Export CSV</button>
          </div>
          <div className="overflow-x-auto max-h-64">
            <table className="w-full text-sm">
              <thead className="bg-slate-950/50 text-xs uppercase text-slate-500 sticky top-0">
                <tr>{["Date", "Provider", "Reference", "Event", "Status", "Error", "Reconciled"].map((h) => <th key={h} className="text-left px-3 py-2">{h}</th>)}</tr>
              </thead>
              <tbody>
                {data.webhookEvents.map((w: any) => (
                  <tr key={w.id} className={`border-t border-slate-800 ${w.status === "failed" ? "bg-red-950/20" : ""}`}>
                    <td className="px-3 py-2 text-xs text-slate-500">{new Date(w.created_at).toLocaleString()}</td>
                    <td className="px-3 py-2">{w.provider}</td>
                    <td className="px-3 py-2 text-xs font-mono break-all">{w.reference}</td>
                    <td className="px-3 py-2 text-xs">{w.event_type}</td>
                    <td className="px-3 py-2">{w.status}</td>
                    <td className="px-3 py-2 text-xs text-slate-400 break-words">{w.error ?? "—"}</td>
                    <td className="px-3 py-2">{w.reconciled ? "✓" : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function PendingDeposits() {
  const qc = useQueryClient();
  const approve = useServerFn(approveFunding);
  const reject = useServerFn(rejectFunding);
  const [busy, setBusy] = useState<string | null>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-pending-funding"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("funding_requests")
        .select("id, amount, method, reference, notes, created_at, status, user_id")
        .eq("status", "pending")
        .order("created_at", { ascending: true });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

  async function run(id: string, action: "approve" | "reject") {
    setBusy(id);
    try {
      if (action === "approve") await approve({ data: { fundingId: id } });
      else await reject({ data: { fundingId: id, reason: "Rejected by admin" } });
      toast.success(action === "approve" ? "Deposit approved" : "Deposit rejected");
      await refetch();
      qc.invalidateQueries();
    } catch (e: any) {
      toast.error(e?.message ?? "Could not update the deposit");
    } finally {
      setBusy(null);
    }
  }

  const rows = data ?? [];

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-lg">
      <div className="flex flex-wrap items-center justify-between gap-2 p-4 border-b border-slate-800">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Wallet className="h-4 w-4 text-slate-400" /> Pending deposits ({rows.length})
        </div>
        <span className="text-xs text-slate-500">Approve only after the payment is confirmed.</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-950/50 text-xs uppercase text-slate-500">
            <tr>{["Requested", "Amount", "Method", "Reference", "Customer", ""].map((h) => <th key={h} className="text-left px-3 py-2">{h}</th>)}</tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={6} className="p-6 text-center text-slate-500"><Loader2 className="inline h-4 w-4 animate-spin" /></td></tr>}
            {!isLoading && rows.length === 0 && (
              <tr><td colSpan={6} className="p-6 text-center text-slate-500">No deposits waiting for approval.</td></tr>
            )}
            {rows.map((r: any) => (
              <tr key={r.id} className="border-t border-slate-800">
                <td className="px-3 py-2 text-xs text-slate-500 whitespace-nowrap">{new Date(r.created_at).toLocaleString()}</td>
                <td className="px-3 py-2 font-medium">{money(r.amount)}</td>
                <td className="px-3 py-2 capitalize text-slate-300">{String(r.method).replace("_", " ")}</td>
                <td className="px-3 py-2 font-mono text-xs text-slate-400">{r.reference ?? "—"}</td>
                <td className="px-3 py-2 font-mono text-xs text-slate-500">{String(r.user_id).slice(0, 8)}</td>
                <td className="px-3 py-2">
                  <div className="flex gap-1">
                    <button
                      disabled={busy === r.id}
                      onClick={() => run(r.id, "approve")}
                      className="inline-flex items-center gap-1 rounded border border-emerald-800 bg-emerald-950/50 px-2 py-1 text-xs text-emerald-300 hover:bg-emerald-900/50 disabled:opacity-40"
                    >
                      {busy === r.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />} Approve
                    </button>
                    <button
                      disabled={busy === r.id}
                      onClick={() => run(r.id, "reject")}
                      className="inline-flex items-center gap-1 rounded border border-red-800 bg-red-950/50 px-2 py-1 text-xs text-red-300 hover:bg-red-900/50 disabled:opacity-40"
                    >
                      <X className="h-3 w-3" /> Reject
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Kpi({ label, value, tone, sub }: { label: string; value: string; tone?: "amber" | "green" | "red"; sub?: string }) {
  const color = tone === "amber" ? "text-amber-400" : tone === "green" ? "text-emerald-400" : tone === "red" ? "text-red-400" : "text-slate-100";
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 sm:p-5">
      <div className="text-xs uppercase text-slate-500">{label}</div>
      <div className={`text-xl sm:text-2xl font-semibold mt-2 ${color}`}>{value}</div>
      {sub && <div className="text-xs text-slate-500 mt-1">{sub}</div>}
    </div>
  );
}
