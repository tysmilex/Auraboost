import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import {
  listProviders,
  createProvider,
  testProviderConnection,
  updateProvider,
  updateProviderKey,
  deleteProvider,
  refreshProviderBalance,
  getLiveProviderBalances,
  syncProviderServices,
  listProviderServicesFor,
  setProviderServicePublished,
} from "@/lib/providers/providers.functions";
import {
  Loader2,
  Plus,
  RefreshCw,
  Plug,
  CheckCircle2,
  AlertCircle,
  CircleDashed,
  Download,
  Trash2,
  X,
  Search,
  KeyRound,
} from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

export const Route = createFileRoute("/control-panel/providers")({
  ssr: false,
  head: () => ({ meta: [{ title: "Providers | AuraBoost Admin" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: ProvidersPage,
});

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(" ");
const money = (value: any, currency?: string | null) =>
  `${Number(value ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${
    currency ? ` ${currency}` : ""
  }`;

const inputClass =
  "w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30";

function ProvidersPage() {
  const list = useServerFn(listProviders);
  const { data, isLoading, refetch } = useQuery({ queryKey: ["providers"], queryFn: () => list({}) });
  const liveBalances = useServerFn(getLiveProviderBalances);
  const live = useQuery({
    queryKey: ["providers-live-balance"],
    queryFn: () => liveBalances({}),
    // Refresh every second without a page reload. On a failure, keep retrying
    // automatically with a small back-off.
    refetchInterval: (query) => {
      const failing = query.state.status === "error" || !!query.state.data?.providers?.some((p: any) => p.error);
      return failing ? 3000 : 1000;
    },
    refetchIntervalInBackground: true,
    staleTime: 0,
    gcTime: 0,
    retry: 1,
  });
  const liveByCode = new Map<string, any>((live.data?.providers ?? []).map((p: any) => [p.code, p]));
  const [adding, setAdding] = useState(false);
  const [browse, setBrowse] = useState<{ code: string; name: string } | null>(null);
  const [keyFor, setKeyFor] = useState<any | null>(null);
  const providers = data ?? [];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Providers</h1>
          <p className="mt-1 text-sm text-slate-400">
            Upstream SMM panels that deliver your orders. API keys are stored server-side and are never displayed again.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => refetch()}
            className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-700 bg-slate-900 px-3 text-sm font-medium text-slate-300 hover:bg-slate-800"
          >
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
          <button
            onClick={() => setAdding(true)}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
          >
            <Plus className="h-4 w-4" /> Add provider
          </button>
        </div>
      </header>

      {isLoading ? (
        <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading providers…
        </div>
      ) : providers.length === 0 ? (
        <EmptyProviders onAdd={() => setAdding(true)} />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {providers.map((p: any) => (
            <ProviderCard
              key={p.id}
              provider={p}
              live={liveByCode.get(p.code)}
              onBrowse={() => setBrowse({ code: p.code, name: p.name })}
              onRotateKey={() => setKeyFor(p)}
              onChanged={() => refetch()}
            />
          ))}
        </div>
      )}

      {adding && <AddProviderDialog onClose={() => setAdding(false)} onCreated={() => refetch()} />}
      {browse && <ImportDialog code={browse.code} name={browse.name} onClose={() => { setBrowse(null); refetch(); }} />}
      {keyFor && <RotateKeyDialog provider={keyFor} onClose={() => setKeyFor(null)} onDone={() => refetch()} />}
    </div>
  );
}

function EmptyProviders({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-700 bg-slate-900 px-6 py-12 text-center">
      <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-primary/15 text-primary">
        <Plug className="h-6 w-6" />
      </div>
      <h2 className="mt-4 text-base font-semibold text-slate-100">No providers connected</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
        AuraBoost has no supplier yet, so no services are available to customers. Add the API URL and API key from your
        SMM panel to import its services.
      </p>
      <button
        onClick={onAdd}
        className="mt-5 inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
      >
        <Plus className="h-4 w-4" /> Add your first provider
      </button>
      <p className="mt-4 text-xs text-slate-500">
        The key is sent to the provider once to verify it, then stored server-side. It is never returned to the browser.
      </p>
    </div>
  );
}

function StatusPill({ provider }: { provider: any }) {
  if (!provider.has_api_key) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-800 bg-amber-950 px-2 py-0.5 text-xs font-medium text-amber-300">
        <AlertCircle className="h-3 w-3" /> No key
      </span>
    );
  }
  if (provider.last_test_ok === true) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-800 bg-emerald-950 px-2 py-0.5 text-xs font-medium text-emerald-300">
        <CheckCircle2 className="h-3 w-3" /> Connected
      </span>
    );
  }
  if (provider.last_test_ok === false) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-red-800 bg-red-950 px-2 py-0.5 text-xs font-medium text-red-300">
        <AlertCircle className="h-3 w-3" /> Failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 text-xs font-medium text-slate-300">
      <CircleDashed className="h-3 w-3" /> Not tested
    </span>
  );
}

function ProviderCard({
  provider,
  live,
  onBrowse,
  onRotateKey,
  onChanged,
}: {
  provider: any;
  live?: any;
  onBrowse: () => void;
  onRotateKey: () => void;
  onChanged: () => void;
}) {
  const test = useServerFn(testProviderConnection);
  const balanceFn = useServerFn(refreshProviderBalance);
  const sync = useServerFn(syncProviderServices);
  const update = useServerFn(updateProvider);
  const remove = useServerFn(deleteProvider);
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [threshold, setThreshold] = useState(String(provider.low_balance_threshold ?? 0));

  useEffect(() => {
    setThreshold(String(provider.low_balance_threshold ?? 0));
  }, [provider.low_balance_threshold]);

  async function run(name: string, fn: () => Promise<any>, success?: string) {
    setBusy(name);
    try {
      const result = await fn();
      if (success) toast.success(success);
      if (name === "test" && result) {
        if (result.ok) toast.success(result.message);
        else toast.error(result.message);
      }
      if (name === "sync" && result) {
        toast.success(`${result.upserted} services imported. Review them before publishing.`);
        setTimeout(onBrowse, 300);
      }
    } catch (e: any) {
      toast.error(e?.message ?? "Something went wrong");
    } finally {
      setBusy(null);
      qc.invalidateQueries({ queryKey: ["providers"] });
      onChanged();
    }
  }

  // Show the live value from the supplier when it is available. The last stored
  // value stays visible only while a refresh is failing, with the error shown.
  const shownBalance = live?.balance ?? provider.balance;
  const shownCurrency = live?.currency ?? provider.balance_currency ?? provider.currency;
  const shownUpdated = live?.balance_updated_at ?? provider.balance_updated_at;
  const low =
    shownBalance != null &&
    provider.low_balance_threshold != null &&
    Number(shownBalance) < Number(provider.low_balance_threshold);

  async function saveThreshold() {
    const value = Number(threshold);
    if (!Number.isFinite(value) || value < 0) {
      toast.error("Enter a threshold of 0 or more.");
      return;
    }
    await run(
      "threshold",
      () => update({ data: { id: provider.id, patch: { low_balance_threshold: value } } }),
      "Low-balance threshold saved",
    );
  }

  return (
    <section className="min-w-0 rounded-lg border border-slate-800 bg-slate-900 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-base font-semibold text-slate-100">{provider.name}</h2>
            <StatusPill provider={provider} />
            {!provider.is_active && (
              <span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 text-xs text-slate-300">Disabled</span>
            )}
          </div>
          <p className="mt-1 break-all text-xs text-slate-500">{provider.api_url}</p>
          {provider.notes && <p className="mt-1 line-clamp-2 text-xs text-slate-500">{provider.notes}</p>}
        </div>
        <label className="flex items-center gap-2 text-xs font-medium text-slate-300">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[#ff6a00]"
            checked={provider.is_active}
            onChange={(e) =>
              run("active", () => update({ data: { id: provider.id, patch: { is_active: e.target.checked } } }))
            }
          />
          Active
        </label>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-xs text-slate-500">Balance</dt>
          <dd className={cx("mt-0.5 font-semibold tabular-nums", low ? "text-amber-300" : "text-slate-100")}>
            {shownBalance != null ? money(shownBalance, shownCurrency) : "—"}
            <span className="mt-0.5 block text-[11px] font-normal text-slate-500">
              {live?.error
                ? "Live refresh failed. Retrying automatically."
                : shownUpdated
                  ? `Live · updated ${new Date(shownUpdated).toLocaleTimeString()}`
                  : "Waiting for live balance…"}
            </span>
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Services</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-slate-100">{provider.service_count}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Live products</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-slate-100">{provider.product_count}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Last test</dt>
          <dd className="mt-0.5 text-slate-300">
            {provider.last_tested_at ? new Date(provider.last_tested_at).toLocaleDateString() : "Never"}
          </dd>
        </div>
      </dl>

      {live?.error && (
        <p className="mt-3 rounded-md border border-red-800/60 bg-red-950/40 px-3 py-2 text-xs text-red-300">
          Balance refresh failed: {live.error}. Retrying automatically.
        </p>
      )}

      {(provider.last_test_message || provider.last_error) && (
        <p
          className={cx(
            "mt-3 rounded-md border px-3 py-2 text-xs",
            provider.last_test_ok === false || provider.last_error
              ? "border-red-800/60 bg-red-950/40 text-red-300"
              : "border-slate-800 bg-slate-950/60 text-slate-400",
          )}
        >
          {provider.last_test_message || provider.last_error}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-slate-800 pt-3">
        <label className="block space-y-1">
          <span className="text-xs text-slate-500">Low-balance alert threshold ({shownCurrency || "USD"})</span>
          <input
            type="number"
            min="0"
            step="0.01"
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
            disabled={busy === "threshold"}
            className={cx(inputClass, "w-32")}
          />
        </label>
        <button
          onClick={saveThreshold}
          disabled={busy === "threshold"}
          className="inline-flex h-10 items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 text-sm font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-40"
        >
          {busy === "threshold" && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save threshold
        </button>
        <span className="pb-2.5 text-xs text-slate-500">Set 0 to turn off the low-balance alert during testing.</span>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {[
          { key: "test", label: "Test connection", icon: Plug, fn: () => test({ data: { id: provider.id } }) },
          { key: "bal", label: "Refresh balance", icon: RefreshCw, fn: () => balanceFn({ data: { code: provider.code } }) },
          { key: "sync", label: "Import services", icon: Download, fn: () => sync({ data: { code: provider.code } }) },
        ].map(({ key, label, icon: Icon, fn }) => (
          <button
            key={key}
            disabled={!!busy || !provider.has_api_key}
            onClick={() => run(key, fn)}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 text-sm font-medium text-slate-300 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy === key ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Icon className="h-3.5 w-3.5" />}
            {label}
          </button>
        ))}
        <button
          disabled={!provider.has_api_key}
          onClick={onBrowse}
          className="inline-flex h-9 items-center rounded-md border border-slate-700 bg-slate-900 px-3 text-sm font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-40"
        >
          Review services
        </button>
        <button
          onClick={onRotateKey}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 text-sm font-medium text-slate-300 hover:bg-slate-800"
        >
          <KeyRound className="h-3.5 w-3.5" /> Replace key
        </button>
        <button
          onClick={() => {
            if (!confirm(`Remove ${provider.name}? Its imported, unpublished services will be deleted.`)) return;
            run("delete", () => remove({ data: { id: provider.id } }), "Provider removed");
          }}
          className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-md border border-red-900 bg-slate-900 px-3 text-sm font-medium text-red-400 hover:bg-red-950/40"
        >
          {busy === "delete" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
          Remove
        </button>
      </div>
    </section>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-slate-200">{label}</span>
      {children}
      {hint && <span className="block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

function Modal({
  title,
  subtitle,
  onClose,
  children,
  wide,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        className={cx(
          "flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-slate-900 shadow-xl sm:rounded-lg",
          wide ? "sm:max-w-4xl" : "sm:max-w-lg",
        )}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-slate-400">{subtitle}</p>}
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

function AddProviderDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const create = useServerFn(createProvider);
  const [name, setName] = useState("");
  const [apiUrl, setApiUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const result = await create({ data: { name, apiUrl, apiKey, notes } });
      toast.success(result?.probe?.message ?? "Provider connected");
      onCreated();
      onClose();
    } catch (e: any) {
      setError(e?.message ?? "Could not add the provider");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title="Add provider" subtitle="AuraBoost tests the connection before saving anything." onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 px-5 py-5">
        <Field label="Provider name">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. My SMM Panel" required />
        </Field>
        <Field label="API URL" hint="The panel's v2 API endpoint, for example https://panel.com/api/v2.">
          <input
            className={inputClass}
            value={apiUrl}
            onChange={(e) => setApiUrl(e.target.value)}
            placeholder="https://panel.example.com/api/v2"
            inputMode="url"
            required
          />
        </Field>
        <Field label="API key" hint="Sent once to verify the connection. Stored server-side and never displayed again.">
          <input
            className={inputClass}
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="Paste the key from the provider"
            autoComplete="off"
            spellCheck={false}
            required
          />
        </Field>
        <Field label="Internal note (optional)">
          <textarea
            className={cx(inputClass, "min-h-20 resize-y")}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={500}
            placeholder="What this provider is used for, pricing notes, account owner…"
          />
        </Field>
        {error && (
          <p role="alert" className="rounded-md border border-red-800/60 bg-red-950/40 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="h-10 rounded-md border border-slate-700 px-4 text-sm font-medium text-slate-300 hover:bg-slate-800">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} Test &amp; save
          </button>
        </div>
      </form>
    </Modal>
  );
}

function RotateKeyDialog({ provider, onClose, onDone }: { provider: any; onClose: () => void; onDone: () => void }) {
  const update = useServerFn(updateProviderKey);
  const [apiKey, setApiKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const probe = await update({ data: { id: provider.id, apiKey } });
      toast.success(probe?.message ?? "Key updated");
      onDone();
      onClose();
    } catch (e: any) {
      setError(e?.message ?? "Could not update the key");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title={`Replace API key for ${provider.name}`} subtitle="The new key is tested before it replaces the old one." onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 px-5 py-5">
        <Field label="New API key">
          <input className={inputClass} value={apiKey} onChange={(e) => setApiKey(e.target.value)} autoComplete="off" spellCheck={false} required />
        </Field>
        {error && (
          <p role="alert" className="rounded-md border border-red-800/60 bg-red-950/40 px-3 py-2 text-sm text-red-300">{error}</p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="h-10 rounded-md border border-slate-700 px-4 text-sm font-medium text-slate-300 hover:bg-slate-800">Cancel</button>
          <button type="submit" disabled={saving} className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} Test &amp; replace
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ImportDialog({ code, name, onClose }: { code: string; name: string; onClose: () => void }) {
  const list = useServerFn(listProviderServicesFor);
  const publish = useServerFn(setProviderServicePublished);
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<"publish" | "unpublish" | null>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["provider-services", code, search],
    queryFn: () => list({ data: { code, search: search || undefined, limit: 300 } }),
  });

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  }

  async function apply(publishValue: boolean) {
    setBusy(publishValue ? "publish" : "unpublish");
    try {
      const result = await publish({ data: { ids: Array.from(selected), publish: publishValue } });
      toast.success(`${result.changed} service(s) ${publishValue ? "published" : "unpublished"}.`);
      setSelected(new Set());
      await refetch();
      qc.invalidateQueries();
    } catch (e: any) {
      toast.error(e?.message ?? "Could not update services");
    } finally {
      setBusy(null);
    }
  }

  const rows = data?.rows ?? [];

  return (
    <Modal
      title={`Services from ${name}`}
      subtitle="Imported services stay hidden from customers until you publish them."
      onClose={onClose}
      wide
    >
      <div className="sticky top-0 z-10 space-y-3 border-b border-slate-800 bg-slate-900 px-5 py-3">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${data?.count ?? 0} imported services…`}
            className={cx(inputClass, "pl-9")}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">{selected.size} selected</span>
          <button
            disabled={selected.size === 0}
            onClick={() => setSelected(new Set(rows.map((r: any) => r.id)))}
            className="text-xs font-medium text-slate-400 underline-offset-2 hover:text-slate-200 hover:underline disabled:opacity-40"
          >
            Select all on this page
          </button>
          <div className="ml-auto flex gap-2">
            <button
              disabled={selected.size === 0 || !!busy}
              onClick={() => apply(false)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-700 px-3 text-sm font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-40"
            >
              {busy === "unpublish" && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Unpublish
            </button>
            <button
              disabled={selected.size === 0 || !!busy}
              onClick={() => apply(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-40"
            >
              {busy === "publish" && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Publish {selected.size || ""}
            </button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 px-5 py-8 text-sm text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading services…
        </div>
      ) : rows.length === 0 ? (
        <div className="px-5 py-10 text-center text-sm text-slate-400">
          No services imported yet. Use <span className="font-medium text-slate-200">Import services</span> on the provider card first.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-slate-950/60 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="w-10 px-3 py-2"></th>
                <th className="px-3 py-2">ID</th>
                <th className="px-3 py-2">Service</th>
                <th className="px-3 py-2">Category</th>
                <th className="px-3 py-2 text-right">Rate / 1k</th>
                <th className="px-3 py-2 text-right">Min</th>
                <th className="px-3 py-2 text-right">Max</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r: any) => (
                <tr key={r.id} className="border-t border-slate-800 hover:bg-slate-800/40">
                  <td className="px-3 py-2">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[#ff6a00]"
                      checked={selected.has(r.id)}
                      onChange={() => toggle(r.id)}
                      aria-label={`Select ${r.name}`}
                    />
                  </td>
                  <td className="px-3 py-2 font-mono text-xs text-slate-500">{r.service_id}</td>
                  <td className="max-w-[260px] px-3 py-2">
                    <div className="truncate font-medium text-slate-200" title={r.name}>{r.name}</div>
                    <div className="truncate text-xs text-slate-500">{r.platform}</div>
                  </td>
                  <td className="max-w-[180px] truncate px-3 py-2 text-xs text-slate-500" title={r.category ?? ""}>{r.category ?? "—"}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-300">{Number(r.cost_per_1k).toFixed(2)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-400">{r.min_order}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-400">{r.max_order}</td>
                  <td className="px-3 py-2">
                    {r.is_published ? (
                      <span className="rounded-full border border-emerald-800 bg-emerald-950 px-2 py-0.5 text-xs font-medium text-emerald-300">Live</span>
                    ) : (
                      <span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 text-xs text-slate-300">Hidden</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}
