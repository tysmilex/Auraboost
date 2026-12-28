import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, RefreshCw } from "lucide-react";
import { getMarkup, updateMarkup, refreshFxRate } from "@/lib/catalog/catalog.functions";

type Row = {
  markup: string;      // normal markup, in %
  tierOn: boolean;     // use a second markup for higher-priced products?
  hi: string;          // second markup, in %
  thr: string;         // threshold, ₦ per 1,000 of the supplier's price
  fx: string;          // ₦ per 1 unit of the supplier's currency (manual)
  fxAuto: boolean;     // follow AbokiRate / Aboki Forex selling rate + ₦5 automatically
};

/** Per-provider pricing: markup (with an optional price tier), and the dollar rate for dollar-priced suppliers. */
export function ProviderMarkupEditor({ compact = false }: { compact?: boolean }) {
  const get = useServerFn(getMarkup);
  const upd = useServerFn(updateMarkup);
  const refresh = useServerFn(refreshFxRate);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["markup"], queryFn: () => get({}) });
  const [rows, setRows] = useState<Record<string, Row>>({});

  useEffect(() => {
    if (!data) return;
    const next: Record<string, Row> = {};
    for (const p of data.providers as any[]) {
      next[p.code] = {
        markup: String(Number((p.markup_percent * 100).toFixed(2))),
        tierOn: p.markup_threshold_ngn != null && p.markup_percent_high != null,
        hi: p.markup_percent_high != null ? String(Number((p.markup_percent_high * 100).toFixed(2))) : "",
        thr: p.markup_threshold_ngn != null ? String(Number(p.markup_threshold_ngn)) : "",
        fx: String(Number(p.fx_rate_to_ngn ?? 1)),
        fxAuto: Boolean(p.fx_auto),
      };
    }
    setRows(next);
  }, [data]);

  const patchRow = (code: string, patch: Partial<Row>) =>
    setRows((r) => ({ ...r, [code]: { ...r[code], ...patch } }));

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["markup"] });
    qc.invalidateQueries({ queryKey: ["products"] });
    qc.invalidateQueries({ queryKey: ["admin-products"] });
    qc.invalidateQueries({ queryKey: ["admin-markup"] });
  };

  const mut = useMutation({
    mutationFn: (args: { code: string; isUsd: boolean }) => {
      const r = rows[args.code];
      const payload: any = {
        provider: args.code,
        markup_percent: Number(r.markup) / 100,
        markup_percent_high: r.tierOn ? Number(r.hi) / 100 : null,
        markup_threshold_ngn: r.tierOn ? Number(r.thr) : null,
      };
      if (args.isUsd) {
        payload.fx_auto = r.fxAuto;
        if (!r.fxAuto) payload.fx_rate_to_ngn = Number(r.fx);
      }
      return upd({ data: payload });
    },
    onSuccess: () => { toast.success("Provider pricing updated"); invalidate(); },
    onError: (e: any) => toast.error(e.message),
  });

  const refreshMut = useMutation({
    mutationFn: () => refresh({}),
    onSuccess: (r: any) => { (r.ok ? toast.success : toast.error)(r.message); invalidate(); },
    onError: (e: any) => toast.error(e.message),
  });

  if (isLoading || !data) return <div className="flex items-center gap-2 text-slate-400 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>;

  const inputCls = "px-2 py-1 bg-slate-950 border border-slate-800 rounded text-sm";

  return (
    <div className={`bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-3 ${compact ? "" : "max-w-2xl"}`}>
      <div className="text-sm font-medium">Pricing per provider</div>
      <p className="text-xs text-slate-400">
        Selling price = provider cost (converted to ₦ using its dollar rate) × (1 + markup). Applied per product based on its provider.
        With a price tier on, a supplier price below the tier price uses the first markup, and a supplier price at or above it uses the second markup.
      </p>
      <div className="space-y-4">
        {(data.providers as any[]).map((p) => {
          const r = rows[p.code];
          if (!r) return null;
          const currency = String(p.currency ?? "NGN").toUpperCase();
          const isUsd = currency !== "NGN";
          const thrLabel = r.thr ? `₦${Number(r.thr).toLocaleString()}` : "the tier price";
          return (
            <div key={p.code} className="space-y-2 border-t border-slate-800 pt-3 first:border-t-0 first:pt-0">
              <div className="flex flex-wrap items-center gap-2">
                <div className="w-40 text-sm">
                  {p.name} <code className="text-xs text-slate-500">{p.code}</code>
                  <div className="text-[11px] text-slate-500">bills in {currency}</div>
                </div>
                <label className="text-xs text-slate-400">{r.tierOn ? `Markup below ${thrLabel}` : "Markup"}</label>
                <input type="number" min={0} max={1000} step={1} value={r.markup}
                  onChange={(e) => patchRow(p.code, { markup: e.target.value })} className={`w-20 ${inputCls}`} />
                <span className="text-slate-500 text-sm">%</span>
                <button
                  disabled={mut.isPending}
                  onClick={() => mut.mutate({ code: p.code, isUsd })}
                  className="px-3 py-1 bg-slate-100 text-slate-900 rounded text-sm font-medium disabled:opacity-50"
                >Save</button>
                {p.is_default && <span className="text-xs text-amber-400">using default</span>}
              </div>

              <div className="flex flex-wrap items-center gap-2 pl-0 sm:pl-40">
                <label className="flex items-center gap-1 text-xs text-slate-400">
                  <input type="checkbox" checked={r.tierOn} onChange={(e) => patchRow(p.code, { tierOn: e.target.checked })} />
                  Use a different markup for higher prices
                </label>
                {r.tierOn && (
                  <>
                    <label className="text-xs text-slate-400">Tier price ₦</label>
                    <input type="number" min={0} step={100} value={r.thr}
                      onChange={(e) => patchRow(p.code, { thr: e.target.value })} className={`w-24 ${inputCls}`} />
                    <label className="text-xs text-slate-400">Markup at or above it</label>
                    <input type="number" min={0} max={1000} step={1} value={r.hi}
                      onChange={(e) => patchRow(p.code, { hi: e.target.value })} className={`w-20 ${inputCls}`} />
                    <span className="text-slate-500 text-sm">%</span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pl-0 sm:pl-40">
                {isUsd ? (
                  <>
                    <label className="flex items-center gap-1 text-xs text-slate-400">
                      <input type="checkbox" checked={r.fxAuto} onChange={(e) => patchRow(p.code, { fxAuto: e.target.checked })} />
                      Follow AbokiRate / Aboki Forex selling rate + ₦5 automatically
                    </label>
                    <label className="text-xs text-slate-400">₦ per {currency}</label>
                    <input type="number" min={0} step={1} value={r.fx} disabled={r.fxAuto}
                      onChange={(e) => patchRow(p.code, { fx: e.target.value })} className={`w-24 ${inputCls} disabled:opacity-60`} />
                    {r.fxAuto && (
                      <button disabled={refreshMut.isPending} onClick={() => refreshMut.mutate()}
                        className="px-2 py-1 border border-slate-700 rounded text-xs flex items-center gap-1 hover:bg-slate-800 disabled:opacity-50">
                        {refreshMut.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />} Refresh now
                      </button>
                    )}
                    <span className="text-[11px] text-slate-500">
                      Rate in use: ₦{Number(p.fx_rate_to_ngn).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                      {p.fx_updated_at ? ` · updated ${new Date(p.fx_updated_at).toLocaleString()}` : ""}
                      {p.fx_source ? ` · ${p.fx_source}` : ""}
                    </span>
                  </>
                ) : (
                  <span className="text-xs text-slate-500">no conversion needed</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="text-xs text-slate-500">Fallback default for providers with no rate: {(data.markup_percent * 100).toFixed(0)}%</div>
    </div>
  );
}
