import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  Layers,
  Loader2,
  RefreshCw,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCurrency } from "@/components/CurrencyProvider";
import { getMarketplaceCatalogue, type MarketplaceService } from "@/lib/marketplace/marketplace.functions";
import { placeMarketplaceOrder } from "@/lib/marketplace/place-order.functions";
import { orderChargeNgn, validateOrderLink, validateQuantity } from "@/lib/marketplace/order-input";

export const Route = createFileRoute("/_authenticated/mass-order")({
  head: () => ({ meta: [{ title: "Mass order | AuraBoost" }] }),
  component: MassOrderPage,
});

type ParsedRow = {
  line: number;
  raw: string;
  serviceId: string;
  link: string;
  quantity: number;
  service: MarketplaceService | null;
  charge: number;
  error: string | null;
};

type SubmitResult = {
  line: number;
  serviceId: string;
  link: string;
  quantity: number;
  ok: boolean;
  orderId?: string;
  error?: string;
};

const PLACEHOLDER = `service_id | link | quantity
1234 | https://instagram.com/yourprofile | 1000
5678 | https://tiktok.com/@yourhandle | 5000`;

function parseRows(text: string, services: MarketplaceService[]): ParsedRow[] {
  const bySupplierId = new Map(services.map((service) => [service.supplier_id, service]));
  const rows: ParsedRow[] = [];

  text.split(/\r?\n/).forEach((rawLine, index) => {
    const raw = rawLine.trim();
    if (!raw || raw.startsWith("#")) return;
    // Skip the example header line when it is pasted by mistake.
    if (/^service_id\s*\|/i.test(raw)) return;

    const parts = raw.split("|").map((part) => part.trim());
    const line = index + 1;
    const serviceId = parts[0] ?? "";
    const link = parts[1] ?? "";
    const qtyText = (parts[2] ?? "").replace(/[,\s]/g, "");
    const quantity = Number(qtyText);

    const base = { line, raw, serviceId, link, quantity, service: null as MarketplaceService | null, charge: 0, error: null as string | null };

    if (parts.length !== 3 || !serviceId || !link || !qtyText) {
      rows.push({ ...base, error: "Use three parts on one line: service_id | link | quantity." });
      return;
    }

    const service = bySupplierId.get(serviceId) ?? null;
    if (!service) {
      rows.push({ ...base, error: `Service ID ${serviceId} is not in the live catalogue.` });
      return;
    }

    const linkCheck = validateOrderLink(link, service.platform);
    if (!linkCheck.ok) {
      rows.push({ ...base, service, error: linkCheck.error });
      return;
    }

    const qtyCheck = validateQuantity(quantity, service.min_order, service.max_order);
    if (!qtyCheck.ok) {
      rows.push({ ...base, service, error: qtyCheck.error });
      return;
    }

    const charge = orderChargeNgn(service.price_per_1k_ngn, quantity);
    if (charge < 1) {
      rows.push({ ...base, service, error: "This quantity is below the minimum order charge." });
      return;
    }

    rows.push({ ...base, service, link: linkCheck.value, charge, error: null });
  });

  return rows;
}

function MassOrderPage() {
  const { user } = Route.useRouteContext();
  const { format } = useCurrency();
  const qc = useQueryClient();
  const listFn = useServerFn(getMarketplaceCatalogue);
  const placeFn = useServerFn(placeMarketplaceOrder);
  const submitting = useRef(false);

  const [text, setText] = useState("");
  const [submittingNow, setSubmittingNow] = useState(false);
  const [results, setResults] = useState<SubmitResult[]>([]);

  const catalogueQuery = useQuery({
    queryKey: ["marketplace"],
    queryFn: () => listFn({}),
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: true,
  });
  const services = useMemo(() => catalogueQuery.data?.services ?? [], [catalogueQuery.data?.services]);

  const walletQuery = useQuery({
    queryKey: ["wallet", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("wallets").select("balance").eq("user_id", user.id).maybeSingle();
      if (error) throw error;
      return { balance: Number(data?.balance ?? 0) };
    },
  });
  const balance = Number(walletQuery.data?.balance ?? 0);
  const walletReady = !walletQuery.isLoading && !walletQuery.isError;

  const rows = useMemo(
    () => (catalogueQuery.data ? parseRows(text, services) : []),
    [text, services, catalogueQuery.data],
  );
  const validRows = rows.filter((row) => !row.error);
  const invalidRows = rows.filter((row) => row.error);
  const total = validRows.reduce((sum, row) => sum + row.charge, 0);
  const fundsOk = walletReady && balance >= total;
  const canSubmit = rows.length > 0 && invalidRows.length === 0 && validRows.length > 0 && fundsOk && !submittingNow;
  const placedCount = results.filter((item) => item.ok).length;

  async function pasteFromClipboard() {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) setText(clip);
      else toast.error("The clipboard is empty.");
    } catch {
      toast.error("Your browser blocked clipboard access. Paste the orders by hand.");
    }
  }

  async function submit() {
    if (!canSubmit || submitting.current) return;
    submitting.current = true;
    setSubmittingNow(true);
    setResults([]);
    const collected: SubmitResult[] = [];
    try {
      for (const row of validRows) {
        if (!row.service) continue;
        const base = { line: row.line, serviceId: row.serviceId, link: row.link, quantity: row.quantity };
        try {
          const response = await placeFn({
            data: { productId: row.service.id, link: row.link, quantity: row.quantity, dripfeed: null },
          });
          if (response?.ok) {
            const placed = response.order as any;
            collected.push({ ...base, ok: true, orderId: String(placed?.id ?? "") });
          } else {
            collected.push({ ...base, ok: false, error: response?.error ?? "The order could not be placed." });
          }
        } catch (error: any) {
          collected.push({ ...base, ok: false, error: error?.message ?? "The order could not be placed." });
        }
      }
      setResults(collected);
      const succeeded = collected.filter((item) => item.ok).length;
      const failed = collected.length - succeeded;
      if (succeeded) {
        toast.success(`${succeeded} order${succeeded === 1 ? "" : "s"} placed.`);
        const placedLines = new Set(collected.filter((item) => item.ok).map((item) => item.line));
        setText((current) =>
          current
            .split(/\r?\n/)
            .filter((_, index) => !placedLines.has(index + 1))
            .join("\n"),
        );
      }
      if (failed) toast.error(`${failed} order${failed === 1 ? "" : "s"} could not be placed. Check the results below.`);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["wallet"] }),
        qc.invalidateQueries({ queryKey: ["orders"] }),
        qc.invalidateQueries({ queryKey: ["marketplace"] }),
      ]);
    } finally {
      submitting.current = false;
      setSubmittingNow(false);
    }
  }

  const catalogueError = catalogueQuery.isError;

  return (
    <div className="space-y-5 animate-float-up">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary-dark">Bulk ordering</p>
          <h1 className="mt-1 text-2xl font-black sm:text-3xl">Mass order</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Paste one order per line as <code className="rounded bg-secondary px-1 py-0.5 font-mono text-xs">service_id | link | quantity</code>.
            Every row is checked against the live catalogue, limits and your wallet balance before anything is submitted.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={pasteFromClipboard}
            disabled={submittingNow}
            className="btn-secondary h-10 px-3.5 text-sm disabled:opacity-50"
          >
            <ClipboardPaste className="h-4 w-4" aria-hidden="true" /> Paste
          </button>
        </div>
      </header>

      {catalogueError ? (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          <p className="font-semibold">The catalogue could not load.</p>
          <p className="mt-1">{catalogueQuery.error?.message ?? "Check your connection and try again."}</p>
          <button
            type="button"
            onClick={() => catalogueQuery.refetch()}
            className="btn-secondary mt-3 h-10 px-3 text-sm"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Retry
          </button>
        </div>
      ) : catalogueQuery.isLoading ? (
        <div role="status" className="grid place-items-center rounded-2xl border border-border bg-card p-10 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading the live catalogue…
          </span>
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <section className="space-y-3 rounded-2xl border border-border bg-card p-3 sm:p-4" aria-label="Mass order input">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="mass-order-text" className="text-sm font-bold">
                Orders
              </label>
              <span className="text-[11px] text-muted-foreground">
                <Link to="/services-catalog" className="font-semibold text-primary-dark underline">
                  Find service IDs in the catalogue
                </Link>
              </span>
            </div>
            <textarea
              id="mass-order-text"
              value={text}
              onChange={(event) => setText(event.target.value)}
              rows={9}
              spellCheck={false}
              readOnly={submittingNow}
              placeholder={PLACEHOLDER}
              className="w-full rounded-xl border border-input bg-background px-3 py-2.5 font-mono text-base leading-relaxed sm:text-sm"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setText(PLACEHOLDER)}
                disabled={submittingNow}
                className="btn-secondary h-10 px-3 text-xs disabled:opacity-50"
              >
                Load example
              </button>
              <button
                type="button"
                onClick={() => {
                  setText("");
                  setResults([]);
                }}
                disabled={!text || submittingNow}
                className="btn-secondary h-10 px-3 text-xs disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Clear
              </button>
              <span className="ml-auto text-xs text-muted-foreground">
                {rows.length} line{rows.length === 1 ? "" : "s"} parsed
              </span>
            </div>
          </section>

          <aside className="space-y-3">
            <div className="rounded-2xl border border-primary-soft bg-primary-light p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary-dark">Order summary</p>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Valid rows</dt>
                  <dd className="font-semibold tabular-nums">{validRows.length}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Rows to fix</dt>
                  <dd className={`font-semibold tabular-nums ${invalidRows.length ? "text-red-700 dark:text-red-300" : ""}`}>
                    {invalidRows.length}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-primary-soft pt-2">
                  <dt className="font-semibold text-foreground">Total cost</dt>
                  <dd className="text-lg font-black tabular-nums text-primary-dark">{format(total)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Wallet balance</dt>
                  <dd className="font-semibold tabular-nums">
                    {walletQuery.isLoading ? "Loading…" : walletQuery.isError ? "Unavailable" : format(balance)}
                  </dd>
                </div>
              </dl>
              {walletQuery.isError ? (
                <p role="alert" className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Could not load your wallet balance.{" "}
                    <button type="button" onClick={() => walletQuery.refetch()} className="font-bold underline">
                      Retry
                    </button>
                  </span>
                </p>
              ) : walletReady && validRows.length > 0 && !fundsOk ? (
                <p className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Your wallet balance is below this total. Reduce the quantity or remove rows.
                </p>
              ) : null}
              <button
                type="button"
                onClick={submit}
                disabled={!canSubmit}
                className="btn-primary mt-4 h-12 w-full text-sm disabled:opacity-50"
              >
                {submittingNow ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Layers className="h-4 w-4" aria-hidden="true" />
                )}
                {submittingNow
                  ? "Placing orders…"
                  : validRows.length
                    ? `Place ${validRows.length} order${validRows.length === 1 ? "" : "s"}`
                    : "Place orders"}
              </button>
              <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                Orders are sent one at a time and each is charged from your wallet. If an order is rejected, its amount
                returns to your wallet.
              </p>
            </div>
          </aside>
        </div>
      )}

      {!catalogueError && !catalogueQuery.isLoading && rows.length > 0 && (
        <section className="rounded-2xl border border-border bg-card" aria-label="Order preview">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <h2 className="text-sm font-bold">Preview</h2>
            <span className="text-[11px] text-muted-foreground">Nothing is submitted until you press Place orders.</span>
          </div>
          <ul className="divide-y divide-border">
            {rows.map((row) => (
              <li key={`${row.line}-${row.raw}`} className="px-4 py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                      <span className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px]">
                        Line {row.line}
                      </span>
                      <span className="font-mono text-[11px]">ID {row.serviceId || "—"}</span>
                      {row.service && (
                        <span className="rounded-full border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground">
                          {row.service.platform}
                        </span>
                      )}
                    </p>
                    {row.service && (
                      <p className="mt-1 break-words text-sm font-semibold leading-snug">{row.service.display_name}</p>
                    )}
                    <p className="mt-1 break-all text-xs text-muted-foreground">{row.link || "No link"}</p>
                    {row.error && (
                      <p className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-red-700 dark:text-red-300">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {row.error}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-xs tabular-nums text-muted-foreground">
                      {Number.isFinite(row.quantity) && row.quantity > 0 ? row.quantity.toLocaleString() : "—"} units
                    </p>
                    <p className="text-sm font-bold tabular-nums">{row.error ? "—" : format(row.charge)}</p>
                    {!row.error && (
                      <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Ready
                      </span>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {results.length > 0 && (
        <section className="rounded-2xl border border-border bg-card" aria-label="Submission results">
          <div className="border-b border-border px-4 py-3">
            <h2 className="text-sm font-bold">
              Results · {placedCount} placed, {results.length - placedCount} failed
            </h2>
          </div>
          <ul className="divide-y divide-border">
            {results.map((item, index) => (
              <li key={`${item.line}-${index}`} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[11px] font-bold">Line {item.line} · ID {item.serviceId}</p>
                  <p className="mt-0.5 break-all text-xs text-muted-foreground">{item.link}</p>
                  {!item.ok && <p className="mt-1 text-xs font-medium text-red-700 dark:text-red-300">{item.error}</p>}
                </div>
                {item.ok ? (
                  <Link
                    to="/orders"
                    search={{ order: item.orderId }}
                    className="inline-flex min-h-11 items-center gap-1.5 text-xs font-bold text-emerald-700 hover:underline dark:text-emerald-300"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" /> Order #{String(item.orderId).slice(0, 8)}
                  </Link>
                ) : (
                  <span className="text-xs font-bold text-red-700 dark:text-red-300">Not placed</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
