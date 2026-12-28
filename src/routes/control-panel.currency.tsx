import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, RefreshCw, Save } from "lucide-react";
import { toast } from "sonner";
import {
  adminListCurrencySettings,
  adminRefreshCurrencyRates,
  adminSetCurrencyRate,
  adminUpdateCurrencySettings,
} from "@/lib/currency.functions";
import { CURRENCY_META, SUPPORTED_CURRENCIES } from "@/lib/currency";

export const Route = createFileRoute("/control-panel/currency")({
  head: () => ({ meta: [{ title: "Currencies | Admin" }, { name: "robots", content: "noindex" }] }),
  component: CurrencyPage,
});

const ROUNDING_LABELS: Record<string, string> = {
  nearest_cent: "Nearest cent (12.34)",
  nearest_whole: "Nearest whole number (12)",
  round_up_cent: "Always round up (12.35)",
};

function CurrencyPage() {
  const qc = useQueryClient();
  const list = useServerFn(adminListCurrencySettings);
  const refresh = useServerFn(adminRefreshCurrencyRates);
  const setRate = useServerFn(adminSetCurrencyRate);
  const saveSettings = useServerFn(adminUpdateCurrencySettings);

  const { data, isLoading } = useQuery({ queryKey: ["admin-currency"], queryFn: () => list({}) });
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [rounding, setRounding] = useState("nearest_cent");
  const [autoUpdate, setAutoUpdate] = useState(false);

  useEffect(() => {
    if (!data) return;
    setRounding(data.rounding);
    setAutoUpdate(data.autoUpdate);
    const next: Record<string, string> = {};
    for (const code of SUPPORTED_CURRENCIES) {
      const rate = data.rates?.[code];
      next[code] = rate != null ? String(rate) : "";
    }
    setDraft(next);
  }, [data]);

  const refreshMut = useMutation({
    mutationFn: () => refresh({}),
    onSuccess: (result: any) => {
      (result.held?.length ? toast.warning : toast.success)(result.message);
      qc.invalidateQueries({ queryKey: ["admin-currency"] });
      qc.invalidateQueries({ queryKey: ["currency-config"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const rateMut = useMutation({
    mutationFn: (args: { currency: string; rate: number | null }) => setRate({ data: args as any }),
    onSuccess: (_r, args) => {
      toast.success(args.rate == null ? `${args.currency} rate cleared` : `${args.currency} rate saved`);
      qc.invalidateQueries({ queryKey: ["admin-currency"] });
      qc.invalidateQueries({ queryKey: ["currency-config"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const settingsMut = useMutation({
    mutationFn: () => saveSettings({ data: { rounding, autoUpdate } as any }),
    onSuccess: () => {
      toast.success("Display settings saved");
      qc.invalidateQueries({ queryKey: ["currency-config"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  if (isLoading || !data) {
    return (
      <div className="flex items-center gap-2 text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading currency settings…
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-semibold">Currencies</h1>
        <p className="mt-1 text-sm text-slate-400">
          Rates are stored as "units of the currency for 1 US dollar". A currency without a saved rate is not shown to
          customers. Orders are still settled in Naira. The NGN rate follows the verified AbokiRate / Aboki Forex selling
          rate plus ₦5; see the Exchange Rate Monitor on the Dashboard.
        </p>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-lg p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-medium">Live exchange rates</div>
          <button
            onClick={() => refreshMut.mutate()}
            disabled={refreshMut.isPending}
            className="inline-flex items-center gap-2 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50"
          >
            {refreshMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Update rates now
          </button>
        </div>
        <p className="text-xs text-slate-500">
          Last update: {data.lastUpdated ? new Date(data.lastUpdated).toLocaleString() : "never"}
          {data.problem ? ` · ${data.problem}` : ""}
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs uppercase text-slate-500">
              <tr>
                <th className="text-left px-2 py-2">Currency</th>
                <th className="text-left px-2 py-2">Rate for $1</th>
                <th className="text-left px-2 py-2">Source</th>
                <th className="text-right px-2 py-2">Save</th>
              </tr>
            </thead>
            <tbody>
              {SUPPORTED_CURRENCIES.map((code) => {
                const info = data.sources?.[code];
                const isBase = code === "USD";
                return (
                  <tr key={code} className="border-t border-slate-800">
                    <td className="px-2 py-2">
                      <div className="font-medium text-slate-200">
                        {code} {CURRENCY_META[code].symbol}
                      </div>
                      <div className="text-xs text-slate-500">{CURRENCY_META[code].name}</div>
                    </td>
                    <td className="px-2 py-2">
                      <input
                        value={isBase ? "1" : (draft[code] ?? "")}
                        onChange={(event) => setDraft((prev) => ({ ...prev, [code]: event.target.value }))}
                        disabled={isBase}
                        inputMode="decimal"
                        placeholder={isBase ? "1" : "not set"}
                        className="w-32 rounded border border-slate-800 bg-slate-950 px-2 py-1 text-sm disabled:opacity-60"
                        aria-label={`${code} rate for one US dollar`}
                      />
                    </td>
                    <td className="px-2 py-2 text-xs text-slate-500">
                      {isBase
                        ? "base currency"
                        : info
                          ? `${info.manual ? "set by you" : (info.source ?? "rate source")}`
                          : "no rate yet"}
                    </td>
                    <td className="px-2 py-2 text-right">
                      {isBase ? (
                        <span className="text-xs text-slate-600">fixed</span>
                      ) : (
                        <div className="flex justify-end gap-1">
                          <button
                            disabled={rateMut.isPending}
                            onClick={() => {
                              const value = Number(draft[code]);
                              if (!Number.isFinite(value) || value <= 0) {
                                toast.error("Enter a rate above zero, or clear the field.");
                                return;
                              }
                              rateMut.mutate({ currency: code, rate: value });
                            }}
                            className="rounded border border-slate-700 px-2 py-1 text-xs text-slate-300 hover:bg-slate-800"
                          >
                            Save
                          </button>
                          <button
                            disabled={rateMut.isPending}
                            onClick={() => {
                              setDraft((prev) => ({ ...prev, [code]: "" }));
                              rateMut.mutate({ currency: code, rate: null });
                            }}
                            className="rounded border border-slate-800 px-2 py-1 text-xs text-slate-500 hover:bg-slate-800"
                          >
                            Clear
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-lg p-5 space-y-4">
        <div className="text-sm font-medium">Display settings</div>

        <label className="flex items-center justify-between gap-3 text-sm text-slate-300">
          <span>
            Update rates automatically
            <span className="block text-xs text-slate-500">
              NGN follows AbokiRate / Aboki Forex (selling rate + ₦5); GBP and EUR use the open daily dataset. A manual
              rate is never overwritten.
            </span>
          </span>
          <input
            type="checkbox"
            checked={autoUpdate}
            onChange={(event) => setAutoUpdate(event.target.checked)}
            className="h-4 w-4 accent-[#ff6a00]"
          />
        </label>

        <label className="block text-sm text-slate-300">
          <span className="mb-1 block">Round converted prices</span>
          <select
            value={rounding}
            onChange={(event) => setRounding(event.target.value)}
            className="w-full max-w-sm rounded border border-slate-800 bg-slate-950 px-3 py-2 text-sm"
          >
            {Object.entries(ROUNDING_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <button
          onClick={() => settingsMut.mutate()}
          disabled={settingsMut.isPending}
          className="inline-flex items-center gap-2 rounded bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
        >
          {settingsMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save settings
        </button>
      </div>
    </div>
  );
}
