import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Loader2,
  Search,
  CheckCircle2,
  X,
  ShieldCheck,
  Eye,
  EyeOff,
  ArrowUpDown,
  AlertTriangle,
  KeyRound,
  Plug,
  ChevronLeft,
  ChevronRight,
  History,
  Download,
} from "lucide-react";
import { toast } from "sonner";
import {
  adminN1Overview,
  adminN1Sync,
  adminN1List,
  adminN1Detail,
  adminN1UpdateService,
  adminN1Bulk,
  adminN1TestConnection,
  adminN1SaveKey,
  adminN1MarkAlertsSeen,
} from "@/lib/n1/n1.functions";

export const Route = createFileRoute("/control-panel/n1")({
  ssr: false,
  head: () => ({ meta: [{ title: "N1 Panel catalogue | AuraBoost Admin" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: N1CataloguePage,
});

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(" ");

const inputClass =
  "w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30";

const usd = (value: number | null | undefined, digits = 2) =>
  value == null || !Number.isFinite(Number(value))
    ? "—"
    : `$${Number(value).toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;

const ngn = (value: number | null | undefined) =>
  value == null || !Number.isFinite(Number(value)) || Number(value) <= 0
    ? "—"
    : `₦${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

const perThousand = (value: number | null | undefined, digits = 2) =>
  value == null || !Number.isFinite(Number(value))
    ? "—"
    : `$${Number(value).toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;

const STATE_LABEL: Record<string, string> = {
  new: "Not reviewed",
  approved: "Approved, not enabled",
  ready: "Ready to publish",
  live: "Live",
  unavailable: "No longer listed",
};

function StatePill({ state, approved, enabled }: { state: string; approved: boolean; enabled: boolean }) {
  const tone =
    state === "live"
      ? "border-emerald-800 bg-emerald-950 text-emerald-300"
      : state === "ready"
        ? "border-[#ff6a00]/40 bg-[#2a1a10] text-[#ffb27a]"
        : state === "approved"
          ? "border-[#ffe3d2]/30 bg-[#3a2415] text-[#ffe3d2]"
          : state === "unavailable"
            ? "border-amber-800 bg-amber-950 text-amber-300"
            : "border-slate-700 bg-slate-800 text-slate-300";
  return (
    <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium", tone)}>
      {STATE_LABEL[state] ?? state}
      {approved && !enabled && state !== "live" ? " · no sell" : ""}
    </span>
  );
}

function N1CataloguePage() {
  const qc = useQueryClient();
  const overview = useServerFn(adminN1Overview);
  const sync = useServerFn(adminN1Sync);
  const list = useServerFn(adminN1List);
  const test = useServerFn(adminN1TestConnection);
  const saveKey = useServerFn(adminN1SaveKey);
  const markSeen = useServerFn(adminN1MarkAlertsSeen);

  const [search, setSearch] = useState("");
  const [platform, setPlatform] = useState("all");
  const [state, setState] = useState("all");
  const [sort, setSort] = useState("platform");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [detailId, setDetailId] = useState<string | null>(null);
  const [keyDraft, setKeyDraft] = useState("");

  const limit = 50;

  const { data: head, isLoading: headLoading, refetch: refetchHead } = useQuery({
    queryKey: ["n1-overview"],
    queryFn: () => overview({}),
    retry: false,
  });

  const { data: pageData, isFetching } = useQuery({
    queryKey: ["n1-list", search, platform, state, sort, page],
    queryFn: () => list({ data: { search, platform, state, sort, limit, offset: page * limit } as any }),
    enabled: Boolean(head),
  });

  const syncMut = useMutation({
    mutationFn: () => sync({}),
    onSuccess: (r: any) => {
      const parts = [`${r.upstream} listed upstream`, `${r.created} new`, `${r.updated} changed`, `${r.missing} no longer listed`];
      toast.success(`Import finished: ${parts.join(", ")}. Nothing was published.`);
      if (r.warnings?.length) toast.warning(r.warnings.join(" "));
      setSelected(new Set());
      setPage(0);
      qc.invalidateQueries({ queryKey: ["n1-list"] });
      refetchHead();
    },
    onError: (e: any) => toast.error(e?.message ?? "The import failed"),
  });

  const testMut = useMutation({
    mutationFn: () => test({}),
    onSuccess: (r: any) => {
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
      refetchHead();
    },
    onError: (e: any) => { toast.error(e?.message ?? "The test failed"); refetchHead(); },
  });

  const keyMut = useMutation({
    mutationFn: () => saveKey({ data: { apiKey: keyDraft } as any }),
    onSuccess: (r: any) => {
      toast.success(r.message ?? "Key saved");
      setKeyDraft("");
      refetchHead();
    },
    onError: (e: any) => toast.error(e?.message ?? "The key was not saved"),
  });

  const seenMut = useMutation({
    mutationFn: () => markSeen({}),
    onSuccess: () => {
      refetchHead();
      qc.invalidateQueries({ queryKey: ["n1-overview"] });
    },
  });

  const rows = pageData?.rows ?? [];
  const total = pageData?.count ?? 0;
  const pages = Math.max(1, Math.ceil(total / limit));
  const markupPercent = pageData?.markup ?? head?.markup ?? 0.20;
  const fx = pageData?.fxRateToNgn ?? head?.fxRateToNgn ?? 0;

  const allOnPage = useMemo(
    () => rows.length > 0 && rows.every((r: any) => selected.has(r.id)),
    [rows, selected],
  );

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">N1 Panel catalogue</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">
            Import your supplier services, look at each price, then choose what AuraBoost sells. Imported services stay
            hidden from customers until you approve and publish them.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => testMut.mutate()}
            disabled={testMut.isPending}
            className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-700 bg-slate-900 px-3 text-sm font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-50"
          >
            {testMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plug className="h-4 w-4" />} Test connection &amp; balance
          </button>
          <button
            onClick={() => syncMut.mutate()}
            disabled={syncMut.isPending || head?.keySource === "none"}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
          >
            {syncMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Import catalogue
          </button>
        </div>
      </header>

      {headLoading ? (
        <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" /> Reading the N1 Panel setup…
        </div>
      ) : !head ? (
        <div className="rounded-lg border border-amber-800/60 bg-amber-950/30 p-5 text-sm text-amber-200">
          The N1 Panel tables are not ready. Run the SQL files in <span className="font-mono">supabase/migrations</span> in
          the Supabase SQL editor, then reload this page.
        </div>
      ) : (
        <>
          {head.keySource === "none" && (
            <section className="rounded-lg border border-amber-800/60 bg-amber-950/30 p-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-amber-200">
                <KeyRound className="h-4 w-4" /> No N1 Panel API key is saved yet
              </h2>
              <p className="mt-1 text-sm text-amber-200/80">
                Paste the key once. It is checked against N1 Panel, then stored on the server only. It is never shown again
                and never sent to a browser.
              </p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  value={keyDraft}
                  onChange={(e) => setKeyDraft(e.target.value)}
                  placeholder="N1 Panel API key"
                  autoComplete="off"
                  spellCheck={false}
                  className={cx(inputClass, "sm:max-w-md")}
                />
                <button
                  onClick={() => keyMut.mutate()}
                  disabled={keyMut.isPending || keyDraft.trim().length < 6}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
                >
                  {keyMut.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Check &amp; save
                </button>
              </div>
            </section>
          )}

          <section className="rounded-lg border border-slate-800 bg-slate-900 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">Supplier monitoring</h2>
                <p className="mt-0.5 text-xs text-slate-500">{head.monitor.detail}</p>
              </div>
              <span className={cx(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold",
                head.monitor.tone === "good" ? "border-emerald-800 bg-emerald-950 text-emerald-300"
                  : head.monitor.tone === "warn" ? "border-amber-800 bg-amber-950 text-amber-300"
                  : head.monitor.tone === "bad" ? "border-red-800 bg-red-950 text-red-300"
                  : "border-slate-700 bg-slate-800 text-slate-300",
              )}>
                {head.monitor.tone === "good" ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
                {head.monitor.label}
              </span>
            </div>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
              <div>
                <dt className="text-xs text-slate-500">Supplier balance</dt>
                <dd className="mt-0.5 font-semibold tabular-nums text-slate-100">
                  {head.provider.balance != null ? `${Number(head.provider.balance).toFixed(4)} ${head.provider.balanceCurrency ?? ""}` : "Not fetched"}
                </dd>
                <dd className="text-[11px] text-slate-500">Updated: {head.provider.balanceUpdatedAt ? new Date(head.provider.balanceUpdatedAt).toLocaleString() : "never"}</dd>
                {head.provider.balanceUpdatedAt && head.provider.balanceUpdatedAt === head.provider.balanceUpdatedAt && (Date.now() - new Date(head.provider.balanceUpdatedAt).getTime() > 24 * 60 * 60 * 1000) && (
                  <dd className="text-[11px] text-amber-300">Stale — run a connection test to refresh</dd>
                )}
              </div>
              <div>
                <dt className="text-xs text-slate-500">Last successful API request</dt>
                <dd className="mt-0.5 text-slate-200">{head.provider.lastSuccessAt ? new Date(head.provider.lastSuccessAt).toLocaleString() : "None recorded"}</dd>
                <dd className="text-[11px] text-slate-500">Last test: {head.provider.lastTestedAt ? new Date(head.provider.lastTestedAt).toLocaleString() : "never"}{head.provider.lastTestOk === true ? " · passed" : head.provider.lastTestOk === false ? " · failed" : ""}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Last synchronization</dt>
                <dd className="mt-0.5 text-slate-200">{head.lastSync ? new Date(head.lastSync).toLocaleString() : "Never imported"}</dd>
                <dd className="text-[11px] text-slate-500">
                  {head.provider.lastSyncStatus === "success" ? "Succeeded" : head.provider.lastSyncStatus === "failed" ? "Failed" : "No import yet"}
                  {head.provider.lastSyncMessage ? ` · ${head.provider.lastSyncMessage}` : ""}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">API error</dt>
                <dd className="mt-0.5 break-words text-xs text-slate-200">{head.provider.lastError ?? "None"}</dd>
                <dd className="text-[11px] text-slate-500">{head.provider.lastErrorAt ? new Date(head.provider.lastErrorAt).toLocaleString() : ""}</dd>
              </div>
            </dl>
            <p className="mt-3 rounded-md border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs text-slate-400">
              Catalogue check: {head.catalogue.activeProducts.toLocaleString()} active product(s), {head.catalogue.sellableLive.toLocaleString()} sellable against live available N1 service(s)
              {head.catalogue.mismatch > 0 ? ` · ${head.catalogue.mismatch.toLocaleString()} mismatch(es) will be blocked at checkout.` : " · no mismatches."}
            </p>
          </section>

          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Services at N1 Panel" value={head.counts.total} hint={`Last import: ${head.lastSync ? new Date(head.lastSync).toLocaleString() : "never"}`} />
            <Stat label="Waiting for review" value={head.counts.new} tone="amber" hint="Hidden from customers" />
            <Stat label="Ready to publish" value={head.counts.ready} tone="brand" hint={`Approved and allowed to sell · ${head.counts.dripfeed} drip-feed capable`} />
            <Stat label="Live for customers" value={head.counts.live} tone="green" hint="Shown in the catalogue" />
          </section>

          <section className="rounded-lg border border-slate-800 bg-slate-900 p-4">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
              <span className="text-slate-400">
                Markup: <span className="font-semibold text-slate-100">{Math.round(markupPercent * 100)}%</span> on every
                service
              </span>
              <span className="text-slate-400">
                Dollar rate in use: <span className="font-semibold text-slate-100">{fx > 0 ? ngn(fx) : "not set"}</span>
              </span>
              <span className="text-slate-400">
                Key:{" "}
                <span className="font-semibold text-slate-100">
                  {head.keySource === "database" ? "saved in AuraBoost" : "missing"}
                </span>
              </span>
              <span className="text-slate-400">
                Account balance:{" "}
                <span className="font-semibold text-slate-100">
                  {head.provider.balance != null ? `${head.provider.balance.toLocaleString()} ${head.provider.balanceCurrency ?? ""}` : "—"}
                </span>
              </span>
            </div>
            <p className="mt-3 rounded-md border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs text-slate-400">
              Customer price = provider price × {1 + markupPercent}. The same rule is used when a customer pays, so a price
              is never marked up twice.
            </p>
            {head.lastError && (
              <p className="mt-2 rounded-md border border-red-800/60 bg-red-950/40 px-3 py-2 text-xs text-red-300">
                Last error from N1 Panel: {head.lastError}
              </p>
            )}
          </section>

          {head.alerts.length > 0 && (
            <section className="rounded-lg border border-slate-800 bg-slate-900 p-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                  <History className="h-4 w-4 text-slate-400" /> Recent changes from N1 Panel
                  {head.unseenAlerts > 0 && (
                    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary">{head.unseenAlerts} new</span>
                  )}
                </h2>
                {head.unseenAlerts > 0 && (
                  <button
                    onClick={() => seenMut.mutate()}
                    className="text-xs font-medium text-slate-400 underline-offset-2 hover:text-slate-200 hover:underline"
                  >
                    Mark all as read
                  </button>
                )}
              </div>
              <ul className="mt-2 space-y-1 text-sm">
                {head.alerts.map((a: any) => (
                  <li key={a.id} className="flex flex-wrap items-baseline gap-2 text-slate-400">
                    <span className={cx("rounded px-1.5 py-0.5 text-xs", a.kind === "price_change" ? "bg-amber-950 text-amber-300" : a.kind === "removed" ? "bg-red-950 text-red-300" : "bg-slate-800 text-slate-300")}>
                      {a.kind === "price_change" ? "price change" : a.kind === "removed" ? "no longer listed" : "new services"}
                    </span>
                    <span className="text-slate-200">{a.service_name ?? `Service ${a.service_id}`}</span>
                    {a.kind === "price_change" && (
                      <span className="text-xs">
                        {usd(a.details?.old_cost)} → {usd(a.details?.new_cost)}
                      </span>
                    )}
                    <span className="text-xs text-slate-500">{new Date(a.created_at).toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="rounded-lg border border-slate-800 bg-slate-900">
            <div className="flex flex-wrap items-end gap-2 border-b border-slate-800 p-4">
              <div className="relative min-w-[220px] flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(0);
                  }}
                  placeholder="Search name, category or N1 ID…"
                  className={cx(inputClass, "pl-9")}
                />
              </div>
              <select
                value={platform}
                onChange={(e) => {
                  setPlatform(e.target.value);
                  setPage(0);
                }}
                className={cx(inputClass, "w-auto")}
                aria-label="Filter by platform"
              >
                <option value="all">All platforms</option>
                {head.platforms.map((p: any) => (
                  <option key={p.platform} value={p.platform}>
                    {p.platform} ({p.count})
                  </option>
                ))}
              </select>
              <select
                value={state}
                onChange={(e) => {
                  setState(e.target.value);
                  setPage(0);
                }}
                className={cx(inputClass, "w-auto")}
                aria-label="Filter by review state"
              >
                <option value="all">All states</option>
                <option value="new">Not reviewed ({head.counts.new})</option>
                <option value="approved">Approved, not enabled ({head.counts.approved})</option>
                <option value="ready">Ready to publish ({head.counts.ready})</option>
                <option value="live">Live ({head.counts.live})</option>
                <option value="unavailable">No longer listed ({head.counts.unavailable})</option>
              </select>
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(0);
                }}
                className={cx(inputClass, "w-auto")}
                aria-label="Sort"
              >
                <option value="platform">Platform, then cheapest</option>
                <option value="price_asc">Price: low to high</option>
                <option value="price_desc">Price: high to low</option>
                <option value="name">Name</option>
                <option value="changed">Recently repriced</option>
                <option value="newest">Recently seen</option>
              </select>
            </div>

            <BulkBar
              selected={selected}
              rows={rows}
              onClear={() => setSelected(new Set())}
              onDone={() => {
                setSelected(new Set());
                qc.invalidateQueries({ queryKey: ["n1-list"] });
                refetchHead();
              }}
            />

            {rows.length === 0 ? (
              <div className="px-4 py-12 text-center text-sm text-slate-400">
                {head.counts.total === 0
                  ? "Nothing imported yet. Press “Import catalogue” to read your N1 Panel services."
                  : "No service matches these filters."}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1040px] text-sm">
                  <thead className="bg-slate-950/60 text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="w-10 px-3 py-2">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-[#ff6a00]"
                          checked={allOnPage}
                          onChange={() => setSelected(allOnPage ? new Set() : new Set(rows.map((r: any) => r.id)))}
                          aria-label="Select every service on this page"
                        />
                      </th>
                      <th className="px-3 py-2">Service</th>
                      <th className="px-3 py-2 text-right">N1 price / 1k</th>
                      <th className="px-3 py-2 text-right">+{Math.round(markupPercent * 100)}%</th>
                      <th className="px-3 py-2 text-right">AuraBoost / 1k</th>
                      <th className="px-3 py-2 text-right">In naira</th>
                      <th className="px-3 py-2 text-right">Min / Max</th>
                      <th className="px-3 py-2">State</th>
                      <th className="px-3 py-2 text-right">Open</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r: any) => (
                      <tr key={r.id} className="border-t border-slate-800 align-top hover:bg-slate-800/40">
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-[#ff6a00]"
                            checked={selected.has(r.id)}
                            onChange={() => toggle(r.id)}
                            aria-label={`Select ${r.name}`}
                          />
                        </td>
                        <td className="max-w-[320px] px-3 py-2">
                          <div className="truncate font-medium text-slate-200" title={r.name}>
                            {r.customerName || r.name}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                            <span className="font-mono">#{r.serviceId}</span>
                            <span>·</span>
                            <span>{r.platform}</span>
                            {r.refillDays != null && (
                              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">{r.refillDays} day refill</span>
                            )}
                            {r.priceChangedAt && (
                              <span className="rounded bg-amber-950 px-1.5 py-0.5 text-amber-300">price moved</span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-slate-400">{perThousand(r.price.costUsd, 4)}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-slate-500">{usd(r.price.markupUsd, 4)}</td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums text-slate-100">{perThousand(r.price.auraUsd, 4)}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-slate-300">{ngn(r.price.auraNgn)}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-slate-400">
                          {Number(r.minOrder).toLocaleString()} / {Number(r.maxOrder).toLocaleString()}
                        </td>
                        <td className="px-3 py-2">
                          <StatePill state={r.state} approved={r.approved} enabled={r.enabled} />
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            onClick={() => setDetailId(r.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800"
                          >
                            <Eye className="h-3 w-3" /> View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 px-4 py-3 text-sm text-slate-400">
              <span>
                {total === 0 ? "0 services" : `${page * limit + 1}–${Math.min(total, page * limit + rows.length)} of ${total}`}
                {isFetching && <Loader2 className="ml-2 inline h-3.5 w-3.5 animate-spin" />}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-700 px-2 text-xs font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Back
                </button>
                <span className="text-xs">
                  Page {page + 1} of {pages}
                </span>
                <button
                  onClick={() => setPage((p) => (p + 1 < pages ? p + 1 : p))}
                  disabled={page + 1 >= pages}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-700 px-2 text-xs font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                >
                  Next <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </section>
        </>
      )}

      {detailId && (
        <DetailModal
          id={detailId}
          onClose={() => setDetailId(null)}
          onChanged={() => {
            qc.invalidateQueries({ queryKey: ["n1-list"] });
            refetchHead();
          }}
        />
      )}
    </div>
  );
}

function Stat({ label, value, hint, tone }: { label: string; value: number; hint: string; tone?: "amber" | "brand" | "green" }) {
  const color =
    tone === "amber" ? "text-amber-300" : tone === "brand" ? "text-primary" : tone === "green" ? "text-emerald-300" : "text-slate-100";
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900 p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={cx("mt-1 text-2xl font-semibold tabular-nums", color)}>{value.toLocaleString()}</div>
      <div className="mt-0.5 text-xs text-slate-500">{hint}</div>
    </div>
  );
}

function BulkBar({
  selected,
  rows,
  onClear,
  onDone,
}: {
  selected: Set<string>;
  rows: any[];
  onClear: () => void;
  onDone: () => void;
}) {
  const bulk = useServerFn(adminN1Bulk);
  const [busy, setBusy] = useState<string | null>(null);

  async function run(action: string, label: string) {
    setBusy(action);
    try {
      const result: any = await bulk({ data: { ids: Array.from(selected), action } as any });
      toast.success(`${result.changed} service(s): ${label}.`);
      if (result.skipped > 0) toast.warning(`${result.skipped} service(s) were skipped because they are not ready.`);
      onClear();
      onDone();
    } catch (e: any) {
      toast.error(e?.message ?? "The action failed");
    } finally {
      setBusy(null);
    }
  }

  if (selected.size === 0) {
    return (
      <div className="border-b border-slate-800 px-4 py-2 text-xs text-slate-500">
        Tick a service to approve, enable or publish it. Publishing is the only step a customer can see.
      </div>
    );
  }

  const actions = [
    { key: "approve", label: "Approve", tone: "plain" },
    { key: "enable", label: "Allow selling", tone: "plain" },
    { key: "publish", label: "Publish to customers", tone: "primary" },
    { key: "disable", label: "Stop selling", tone: "plain" },
    { key: "unapprove", label: "Back to review", tone: "plain" },
    { key: "unpublish", label: "Unpublish", tone: "plain" },
  ] as const;

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 bg-slate-950/40 px-4 py-2">
      <span className="text-xs font-medium text-slate-300">{selected.size} selected</span>
      <button onClick={onClear} className="text-xs text-slate-400 underline-offset-2 hover:text-slate-200 hover:underline">
        Clear
      </button>
      <div className="ml-auto flex flex-wrap gap-2">
        {actions.map((a) => (
          <button
            key={a.key}
            disabled={!!busy}
            onClick={() => run(a.key, a.label.toLowerCase())}
            className={cx(
              "inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium disabled:opacity-40",
              a.tone === "primary"
                ? "bg-primary text-primary-foreground hover:bg-primary-hover"
                : "border border-slate-700 text-slate-300 hover:bg-slate-800",
            )}
          >
            {busy === a.key && <Loader2 className="h-3 w-3 animate-spin" />}
            {a.tone === "primary" ? (
              <CheckCircle2 className="h-3 w-3" />
            ) : a.key.startsWith("un") || a.key === "disable" ? (
              <EyeOff className="h-3 w-3" />
            ) : (
              <ShieldCheck className="h-3 w-3" />
            )}
            {a.label}
          </button>
        ))}
      </div>
      <span className="w-full text-[11px] text-slate-500 sm:w-auto">{rows.length} on this page</span>
    </div>
  );
}

function DetailModal({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const detail = useServerFn(adminN1Detail);
  const update = useServerFn(adminN1UpdateService);
  const bulk = useServerFn(adminN1Bulk);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["n1-detail", id],
    queryFn: () => detail({ data: { id } as any }),
  });

  const [customerName, setCustomerName] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!data) return;
    setCustomerName(data.row.customer_name ?? "");
    setCategory(data.row.category ?? "");
    setDescription(data.row.customer_description ?? "");
    setNote(data.row.review_note ?? "");
    // Refill the form only when a different service is opened.
  }, [id, data?.row.id]);

  const saveMut = useMutation({
    mutationFn: () =>
      update({
        data: {
          id,
          customerName: customerName || null,
          customerDescription: description || null,
          category: category || null,
          reviewNote: note || null,
        } as any,
      }),
    onSuccess: () => {
      toast.success("Saved");
      refetch();
      onChanged();
    },
    onError: (e: any) => toast.error(e?.message ?? "Could not save"),
  });

  const actionMut = useMutation({
    mutationFn: (action: string) => bulk({ data: { ids: [id], action } as any }),
    onSuccess: (_r, action) => {
      toast.success(`Service: ${action}.`);
      refetch();
      onChanged();
    },
    onError: (e: any) => toast.error(e?.message ?? "The action failed"),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-slate-900 shadow-xl sm:max-w-4xl sm:rounded-lg"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Service details"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-slate-100">
              {data ? data.row.customer_name || data.row.name : "Service"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              N1 Panel service #{data?.row.service_id ?? ""} · {data?.row.platform ?? ""}
            </p>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          {isLoading || !data ? (
            <div className="flex items-center gap-2 text-sm text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading…
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-4">
                <PriceBox label="N1 Panel price / 1k" value={perThousand(data.price.costUsd, 4)} />
                <PriceBox label={`Markup ${Math.round(data.markup * 100)}%`} value={usd(data.price.markupUsd, 4)} />
                <PriceBox label="AuraBoost price / 1k" value={perThousand(data.price.auraUsd, 4)} strong />
                <PriceBox label="In naira / 1k" value={ngn(data.price.auraNgn)} />
              </div>
              <p className="text-xs text-slate-500">
                Rate used: {data.fxRateToNgn > 0 ? `${ngn(data.fxRateToNgn)} for $1` : "no dollar rate set yet"}. The
                customer pays the naira price; the dollar price is the base.
              </p>

              <div className="flex flex-wrap gap-2">
                <ActionBtn label="Approve" onClick={() => actionMut.mutate("approve")} disabled={actionMut.isPending} />
                <ActionBtn label="Allow selling" onClick={() => actionMut.mutate("enable")} disabled={actionMut.isPending} />
                <ActionBtn label="Publish to customers" primary onClick={() => actionMut.mutate("publish")} disabled={actionMut.isPending} />
                <ActionBtn label="Unpublish" onClick={() => actionMut.mutate("unpublish")} disabled={actionMut.isPending} />
                <ActionBtn label="Back to review" onClick={() => actionMut.mutate("unapprove")} disabled={actionMut.isPending} />
              </div>

              <section>
                <h3 className="text-sm font-semibold text-slate-200">What N1 Panel supplied</h3>
                <dl className="mt-2 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                  <Row label="Name" value={data.row.name} />
                  <Row label="Category" value={data.row.category || "—"} />
                  <Row label="Type" value={data.row.service_type || "—"} />
                  <Row label="Refill" value={data.row.refill_days ? `${data.row.refill_days} days` : data.row.refill ? "yes" : "no"} />
                  <Row label="Cancel" value={data.row.cancellable ? "yes" : "no"} />
                  <Row label="Drip feed" value={data.row.dripfeed ? "yes" : "no"} />
                  <Row label="Start time" value={data.row.start_time || "not supplied"} />
                  <Row label="Delivery time" value={data.row.delivery_time || "not supplied"} />
                  <Row label="Speed" value={data.row.delivery_speed || "not supplied"} />
                  <Row label="Retention" value={data.row.retention || "not supplied"} />
                  <Row label="Drop info" value={data.row.drop_info || "not supplied"} />
                  <Row label="Limits" value={`${Number(data.row.min_order).toLocaleString()} – ${Number(data.row.max_order).toLocaleString()} per order`} />
                </dl>
                {data.row.description && (
                  <p className="mt-2 rounded-md border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs text-slate-400">
                    {data.row.description}
                  </p>
                )}
              </section>

              <section className="rounded-lg border border-slate-800 bg-slate-950/40 p-4">
                <h3 className="text-sm font-semibold text-slate-200">What customers will see</h3>
                <div className="mt-3 space-y-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-300">Customer name</span>
                    <input
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder={data.row.name}
                      className={inputClass}
                      maxLength={160}
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-300">Category</span>
                    <input value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass} maxLength={80} />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-300">Description</span>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder={data.row.description ?? "Write a short, honest description."}
                      className={cx(inputClass, "min-h-20 resize-y")}
                      maxLength={1200}
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-300">Private review note</span>
                    <input value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} maxLength={1000} />
                  </label>
                  <div className="flex justify-end">
                    <button
                      onClick={() => saveMut.mutate()}
                      disabled={saveMut.isPending}
                      className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
                    >
                      {saveMut.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save wording
                    </button>
                  </div>
                </div>
              </section>

              <section>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                  <ArrowUpDown className="h-4 w-4 text-slate-400" /> Price history
                </h3>
                {data.history.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">No price change recorded since the first import.</p>
                ) : (
                  <ul className="mt-2 space-y-1 text-xs text-slate-400">
                    {data.history.map((h: any, i: number) => (
                      <li key={i} className="flex flex-wrap items-center gap-2">
                        <span className="text-slate-200">
                          {usd(h.oldCost, 4)} → {usd(h.newCost, 4)}
                        </span>
                        <span className={cx(h.changePercent != null && h.changePercent > 0 ? "text-amber-300" : "text-emerald-300")}>
                          {h.changePercent != null ? `${h.changePercent > 0 ? "+" : ""}${h.changePercent}%` : ""}
                        </span>
                        <span>{new Date(h.detectedAt).toLocaleString()}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {data.product && (
                <p className="flex items-center gap-2 rounded-md border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs text-slate-400">
                  {data.product.is_active ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                  )}
                  Customer product: {data.product.is_active ? "live" : "hidden"}
                  {data.product.disabled_reason ? ` · ${data.product.disabled_reason}` : ""}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PriceBox({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="rounded-md border border-slate-800 bg-slate-950/60 px-3 py-2">
      <div className="text-[11px] uppercase tracking-wide text-slate-500">{label}</div>
      <div className={cx("mt-0.5 tabular-nums", strong ? "text-base font-semibold text-slate-100" : "text-sm text-slate-300")}>{value}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-slate-800/60 py-1">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="text-right text-xs text-slate-300">{value}</dd>
    </div>
  );
}

function ActionBtn({
  label,
  onClick,
  primary,
  disabled,
}: {
  label: string;
  onClick: () => void;
  primary?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cx(
        "inline-flex h-8 items-center rounded-md px-3 text-xs font-medium disabled:opacity-40",
        primary ? "bg-primary text-primary-foreground hover:bg-primary-hover" : "border border-slate-700 text-slate-300 hover:bg-slate-800",
      )}
    >
      {label}
    </button>
  );
}
