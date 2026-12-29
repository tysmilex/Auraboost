import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, FileSpreadsheet, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { adminN1Orders } from "@/lib/n1/n1-orders.functions";
import { adminN1Export } from "@/lib/n1/n1-export.functions";
import { dripfeedSummary } from "@/lib/marketplace/dripfeed";

export const Route = createFileRoute("/control-panel/n1-orders")({
  ssr: false,
  head: () => ({ meta: [{ title: "N1 Panel orders | AuraBoost Admin" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: N1OrdersPage,
});

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(" ");

const ngn = (value: number | null | undefined) =>
  value == null || !Number.isFinite(Number(value))
    ? "—"
    : `₦${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

const usd = (value: number | null | undefined) =>
  value == null || !Number.isFinite(Number(value))
    ? "—"
    : `$${Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function Card({ label, value, hint, strong }: { label: string; value: string; hint: string; strong?: boolean }) {
  return (
    <div className={cx("rounded-lg border p-4", strong ? "border-emerald-800 bg-emerald-950/30" : "border-slate-800 bg-slate-900")}>
      <div className="text-xs text-slate-400">{label}</div>
      <div className={cx("mt-1 text-xl font-semibold tabular-nums", strong ? "text-emerald-300" : "text-slate-100")}>{value}</div>
      <div className="mt-1 text-xs text-slate-500">{hint}</div>
    </div>
  );
}

function N1OrdersPage() {
  const ordersFn = useServerFn(adminN1Orders);
  const exportFn = useServerFn(adminN1Export);
  const [exporting, setExporting] = useState(false);

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ["n1-orders"],
    queryFn: () => ordersFn({}),
    retry: false,
  });

  async function downloadCatalogue() {
    setExporting(true);
    try {
      const result: any = await exportFn({});
      const blob = new Blob([result.csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `n1-catalogue-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${result.count} services`);
    } catch (e: any) {
      toast.error(e?.message ?? "The export failed");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link to="/control-panel/n1" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200">
            <ArrowLeft className="h-3.5 w-3.5" /> N1 Panel catalogue
          </Link>
          <h1 className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">N1 Panel orders and profit</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">
            Every order AuraBoost sends to N1 Panel, what the customer paid, what the supplier cost, and the difference.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-700 bg-slate-900 px-3 text-sm font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-50"
          >
            {isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Refresh
          </button>
          <button
            onClick={downloadCatalogue}
            disabled={exporting}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
          >
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />} Export catalogue
          </button>
        </div>
      </header>

      {isLoading ? (
        <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" /> Reading the N1 Panel orders…
        </div>
      ) : error ? (
        <div className="rounded-lg border border-amber-800/60 bg-amber-950/30 p-5 text-sm text-amber-200">
          {(error as any)?.message ?? "The N1 Panel tables are not ready. Run the SQL files in supabase/migrations in the Supabase SQL editor, then reload."}
        </div>
      ) : data ? (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Card label="Orders sent" value={data.total.toLocaleString()} hint={`${data.counts.completed} completed · ${data.counts.partial} partial · ${data.counts.pending + data.counts.processing} open`} />
            <Card label="Excluded from sales" value={(data.counts.failed + data.counts.canceled + data.counts.refunded).toLocaleString()} hint={`${data.refundedNgn ? `${ngn(data.refundedNgn)} refunded · ` : ""}${ngn(data.excludedNgn)} not counted as sales`} />
            <Card label="Recognised sales" value={ngn(data.salesNgn)} hint={`Supplier cost ${ngn(data.costNgn)}${data.costUsd != null ? ` (${usd(data.costUsd)})` : ""}`} />
            <Card label="Order profit" value={ngn(data.profitNgn)} hint={`Sales - supplier cost (before deposit fees) · Last 30 days: ${ngn(data.profit30Ngn)} on ${ngn(data.sales30Ngn)} of sales`} strong />
          </section>
          <div className="rounded-lg border border-slate-800 bg-slate-900 px-4 py-3 text-xs text-slate-400">
            Only completed and delivered value counts as sales. Pending, processing, cancelled, failed and fully refunded orders count ₦0; partial orders count only the delivered share. Refunds recorded: {ngn(data.refundedNgn)} across {data.total} order(s).
            {data.unknownCostOrders > 0 && <span className="text-amber-300"> {data.unknownCostOrders} recognised order(s) have no saved supplier cost and are left out of profit.</span>}
          </div>

          <section className="rounded-lg border border-slate-800 bg-slate-900">
            <div className="border-b border-slate-800 p-4">
              <h2 className="text-sm font-semibold text-slate-100">Latest orders</h2>
              <p className="mt-1 text-xs text-slate-500">
                Supplier cost is saved when the order is placed. Orders created before the cost snapshot say "not
                recorded" and are left out of the profit figure.
              </p>
            </div>
            {data.recent.length === 0 ? (
              <p className="p-4 text-sm text-slate-400">
                No customer order has been sent to N1 Panel yet. Orders appear here once a published N1 service is bought.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-slate-500">
                    <tr>
                      <th className="p-3 font-medium">Date</th>
                      <th className="p-3 font-medium">Service</th>
                      <th className="p-3 text-right font-medium">Qty</th>
                      <th className="p-3 font-medium">Delivery</th>
                      <th className="p-3 text-right font-medium">Customer paid</th>
                      <th className="p-3 text-right font-medium">Refunded</th>
                      <th className="p-3 text-right font-medium">Supplier cost</th>
                      <th className="p-3 text-right font-medium">Order profit</th>
                      <th className="p-3 font-medium">Status</th>
                      <th className="p-3 font-medium">N1 order</th>
                    </tr>
                  </thead>
                  <tbody className="text-slate-300">
                    {data.recent.map((o: any) => (
                      <tr key={o.id} className="border-t border-slate-800">
                        <td className="whitespace-nowrap p-3 text-slate-500">{new Date(o.createdAt).toLocaleDateString()}</td>
                        <td className="max-w-[260px] truncate p-3" title={o.serviceName}>
                          {o.serviceName}
                        </td>
                        <td className="p-3 text-right tabular-nums">{o.quantity.toLocaleString()}</td>
                        <td className="p-3 text-xs text-slate-400">{dripfeedSummary(o.dripfeed, o.dripfeedRuns, o.dripfeedInterval, o.dripfeedBatchQuantity)}</td>
                        <td className="p-3 text-right tabular-nums">{ngn(o.priceNgn)}</td>
                        <td className="p-3 text-right tabular-nums text-amber-300">{o.refundedNgn > 0 ? ngn(o.refundedNgn) : "—"}</td>
                        <td className="p-3 text-right tabular-nums text-slate-400">{o.costNgn == null ? "not recorded" : ngn(o.costNgn)}</td>
                        <td className={`p-3 text-right tabular-nums ${!o.recognised || o.profitNgn <= 0 ? "text-slate-500" : "text-emerald-300"}`}>
                          {!o.recognised ? ngn(0) : o.profitNgn == null ? "—" : ngn(o.profitNgn)}
                        </td>
                        <td className="p-3">
                          <span
                            className={cx(
                              "rounded px-1.5 py-0.5",
                              o.effectiveStatus === "completed"
                                ? "bg-emerald-950 text-emerald-300"
                                : o.effectiveStatus === "partial"
                                  ? "bg-orange-950 text-orange-300"
                                  : ["failed", "cancelled", "canceled", "refunded"].includes(o.effectiveStatus)
                                    ? "bg-red-950 text-red-300"
                                    : "bg-slate-800 text-slate-300",
                            )}
                          >
                            {o.effectiveStatus === "partial" ? "Partial" : (o.providerStatus || o.effectiveStatus)}
                          </span>
                          {o.error && (
                            <span className="ml-1 text-red-400" title={o.error}>
                              !
                            </span>
                          )}
                        </td>
                        <td className="p-3 font-mono text-xs text-slate-500">{o.providerOrderId ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
