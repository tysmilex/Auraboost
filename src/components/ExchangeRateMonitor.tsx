import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, CheckCircle2, Loader2, Pause, Play, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  getExchangeRateMonitor,
  refreshExchangeRateNow,
  setExchangeRateAutoUpdates,
} from "@/lib/exchange-rate.functions";

const money = (n: any) =>
  `₦${Number(n ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function timeText(iso: string | null | undefined): string {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Never";
  return d.toLocaleString();
}

function StatusBadge({ status, outdated }: { status: string; outdated?: boolean }) {
  if (status === "active") {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-emerald-950 px-2 py-0.5 text-xs text-emerald-300">
        <CheckCircle2 className="h-3 w-3" /> Active
      </span>
    );
  }
  if (status === "outdated" || outdated) {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-amber-950 px-2 py-0.5 text-xs text-amber-300">
        <AlertTriangle className="h-3 w-3" /> Outdated
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded bg-red-950 px-2 py-0.5 text-xs text-red-300">
      <AlertTriangle className="h-3 w-3" /> Unavailable
    </span>
  );
}

/**
 * Exchange Rate Monitor section for the existing admin dashboard.
 * Shows both approved parallel-market sources, the selected selling rate,
 * the ₦5 addition, the final Aura Boost rate, timestamps, status, history,
 * a manual refresh and the automatic-update switch.
 */
export function ExchangeRateMonitor() {
  const qc = useQueryClient();
  const get = useServerFn(getExchangeRateMonitor);
  const refresh = useServerFn(refreshExchangeRateNow);
  const setAuto = useServerFn(setExchangeRateAutoUpdates);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["exchange-rate-monitor"],
    queryFn: () => get({}),
    refetchInterval: 5_000,
    refetchIntervalInBackground: true,
    staleTime: 0,
    retry: 1,
  });

  const refreshMut = useMutation({
    mutationFn: () => refresh({}),
    onSuccess: (r: any) => {
      (r.ok ? toast.success : toast.warning)(r.message ?? "Rate check finished");
      qc.invalidateQueries({ queryKey: ["exchange-rate-monitor"] });
      qc.invalidateQueries({ queryKey: ["currency-config"] });
      qc.invalidateQueries({ queryKey: ["admin-currency"] });
      qc.invalidateQueries({ queryKey: ["markup"] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Could not refresh the rate"),
  });

  const autoMut = useMutation({
    mutationFn: (enabled: boolean) => setAuto({ data: { enabled } }),
    onSuccess: (_r, enabled) => {
      toast.success(enabled ? "Automatic rate updates are on" : "Automatic rate updates are paused");
      qc.invalidateQueries({ queryKey: ["exchange-rate-monitor"] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Could not change the setting"),
  });

  if (isLoading || !data) {
    return (
      <div className="rounded-lg border border-slate-800 bg-slate-900 p-5">
        <div className="flex items-center gap-2 text-slate-400">
          {isError ? (
            <>
              <AlertTriangle className="h-4 w-4 text-red-400" /> Exchange Rate Monitor could not load:{" "}
              {String((error as any)?.message ?? "unknown error")}
            </>
          ) : (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Loading Exchange Rate Monitor…
            </>
          )}
        </div>
      </div>
    );
  }

  const r = data.providers.abokirate;
  const f = data.providers.abokiforex;
  const history = data.history ?? [];

  return (
    <section className="space-y-4 rounded-lg border border-slate-800 bg-slate-900 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Exchange Rate Monitor</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Parallel-market USD/NGN selling rates from the two approved sources. Aura Boost rate = selected selling rate + ₦5.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => autoMut.mutate(!data.automaticUpdates)}
            disabled={autoMut.isPending}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-50"
          >
            {autoMut.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : data.automaticUpdates ? (
              <Pause className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            {data.automaticUpdates ? "Pause automatic updates" : "Resume automatic updates"}
          </button>
          <button
            onClick={() => refreshMut.mutate()}
            disabled={refreshMut.isPending}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
          >
            {refreshMut.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Refresh now
          </button>
        </div>
      </div>

      {!data.automaticUpdates && (
        <div className="rounded-md border border-amber-800/60 bg-amber-950/40 px-3 py-2 text-xs text-amber-200">
          Automatic updates are paused. The current rate stays in use until you resume updates or press Refresh now.
        </div>
      )}

      {data.discrepancy?.flagged && data.discrepancy.message && (
        <div className="flex items-start gap-2 rounded-md border border-amber-800/60 bg-amber-950/40 px-3 py-2 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <div className="font-semibold">Rate source discrepancy</div>
            <div>{data.discrepancy.message}</div>
            {data.held && (
              <div className="mt-1">
                The previous verified rate {money(data.appliedRate)} is still in use.
              </div>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs uppercase tracking-wide text-slate-500">AbokiRate</div>
            <StatusBadge status={r.status} outdated={r.outdated} />
          </div>
          <div className="mt-2 text-2xl font-semibold">{r.sell != null ? money(r.sell) : "—"}</div>
          <div className="text-xs text-slate-500">Parallel selling rate per $1</div>
          <div className="mt-2 space-y-0.5 text-[11px] text-slate-500">
            <div>Buy rate: {r.buy != null ? money(r.buy) : "—"}</div>
            <div>Last successful retrieval: {timeText(r.lastSuccessAt)}</div>
            <div>Published: {timeText(r.publishedAt)}</div>
            {r.lastError && <div className="break-words text-red-400">{r.lastError}</div>}
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs uppercase tracking-wide text-slate-500">Aboki Forex</div>
            <StatusBadge status={f.status} outdated={f.outdated} />
          </div>
          <div className="mt-2 text-2xl font-semibold">{f.sell != null ? money(f.sell) : "—"}</div>
          <div className="text-xs text-slate-500">Parallel selling rate per $1</div>
          <div className="mt-2 space-y-0.5 text-[11px] text-slate-500">
            <div>Buy rate: {f.buy != null ? money(f.buy) : "—"}</div>
            <div>Last successful retrieval: {timeText(f.lastSuccessAt)}</div>
            <div>Published: {timeText(f.publishedAt)}</div>
            {!f.configured && (
              <div className="text-amber-300">
                Not connected: the official API needs a paid key (₦70,000/month, 100 requests/day). No subscription was bought.
              </div>
            )}
            {f.lastError && f.configured && <div className="break-words text-red-400">{f.lastError}</div>}
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
          <div className="text-xs uppercase tracking-wide text-slate-500">Aura Boost USD/NGN rate</div>
          <div className="mt-2 text-2xl font-semibold text-primary">
            {data.appliedRate != null ? money(data.appliedRate) : "—"}
          </div>
          <div className="text-xs text-slate-500">Current customer-facing conversion rate</div>
          <div className="mt-2 space-y-0.5 text-[11px] text-slate-500">
            <div>
              Selected reference:{" "}
              {data.selectedSellRate != null
                ? `${money(data.selectedSellRate)} (${data.selectedProviderLabel ?? "—"})`
                : "—"}
            </div>
            <div>Additional amount: {money(data.additionalNgn)} per $1</div>
            <div>
              Candidate rate (sell + ₦5):{" "}
              {data.candidateAuraRate != null ? money(data.candidateAuraRate) : "—"}
              {data.held ? " (held)" : ""}
            </div>
            <div>Last applied: {timeText(data.appliedUpdatedAt)}</div>
            {data.appliedSource && <div className="break-words">{data.appliedSource}</div>}
            <div className="pt-1 text-slate-400">{data.message}</div>
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-slate-800">
        <div className="border-b border-slate-800 px-4 py-2 text-sm font-medium text-slate-300">
          Historical rate changes ({history.length})
        </div>
        <div className="max-h-64 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-slate-950/80 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2 text-left">Applied at</th>
                <th className="px-3 py-2 text-left">Source</th>
                <th className="px-3 py-2 text-right">Selling rate</th>
                <th className="px-3 py-2 text-right">+ ₦5</th>
                <th className="px-3 py-2 text-right">Aura Boost rate</th>
              </tr>
            </thead>
            <tbody>
              {history.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-4 text-center text-slate-500">
                    No rate changes recorded yet.
                  </td>
                </tr>
              )}
              {history.map((h: any, i: number) => (
                <tr key={`${h.createdAt}-${i}`} className="border-t border-slate-800">
                  <td className="whitespace-nowrap px-3 py-2 text-xs text-slate-400">
                    {timeText(h.applied_at ?? h.createdAt)}
                  </td>
                  <td className="px-3 py-2 text-xs text-slate-300">
                    {h.selected_provider === "abokiforex" ? "Aboki Forex API" : "AbokiRate"}
                    {h.previous_rate != null && (
                      <span className="ml-1 text-slate-500">
                        (was {money(h.previous_rate)})
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(h.selected_sell_rate)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(h.additional_ngn ?? 5)}</td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-emerald-300">
                    {money(h.new_rate)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
