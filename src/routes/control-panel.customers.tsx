import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listCustomers, getCustomerDetail, adjustWallet, setCustomerStatus } from "@/lib/admin/admin.functions";
import { useEffect, useMemo, useState } from "react";
import { Loader2, X, Search, RefreshCw, Wallet, AlertTriangle, ExternalLink, LifeBuoy, Receipt } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/control-panel/customers")({
  validateSearch: (search: Record<string, unknown>) => ({
    q: typeof search.q === "string" && search.q ? search.q : undefined,
    userId: typeof search.userId === "string" && search.userId ? search.userId : undefined,
  }),
  head: () => ({ meta: [{ title: "Customers & investigation | AuraBoost Admin" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: CustomersPage,
});

const money = (n: any) => `₦${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const when = (value: any) => (value ? new Date(value).toLocaleString() : "—");

const STATUS_TONE: Record<string, string> = {
  completed: "bg-emerald-950 text-emerald-300 border-emerald-800",
  partial: "bg-orange-950 text-orange-300 border-orange-800",
  processing: "bg-[#2a1a10] text-[#ffb27a] border-[#ff6a00]/40",
  pending: "bg-slate-800 text-slate-300 border-slate-700",
  cancelled: "bg-red-950 text-red-300 border-red-800",
  failed: "bg-red-950 text-red-300 border-red-800",
  refunded: "bg-amber-950 text-amber-300 border-amber-800",
  active: "bg-emerald-950 text-emerald-300 border-emerald-800",
  suspended: "bg-amber-950 text-amber-300 border-amber-800",
  banned: "bg-red-950 text-red-300 border-red-800",
  open: "bg-amber-950 text-amber-300 border-amber-800",
  answered: "bg-emerald-950 text-emerald-300 border-emerald-800",
  closed: "bg-slate-800 text-slate-300 border-slate-700",
};

function Pill({ value }: { value: string }) {
  const key = String(value || "").toLowerCase();
  return (
    <span className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-medium capitalize ${STATUS_TONE[key] ?? "bg-slate-800 border-slate-700 text-slate-300"}`}>
      {value}
    </span>
  );
}

function CustomersPage() {
  const search = Route.useSearch();
  const list = useServerFn(listCustomers);
  const [q, setQ] = useState(search.q ?? "");
  const [openId, setOpenId] = useState<string | null>(search.userId ?? null);

  useEffect(() => {
    if (search.userId) setOpenId(search.userId);
  }, [search.userId]);

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ["admin-customers", q],
    queryFn: () => list({ data: { search: q } }),
    refetchInterval: 20_000,
    refetchOnWindowFocus: true,
    retry: 2,
  });

  const rows = useMemo(() => data ?? [], [data]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Customers</h1>
          <p className="mt-1 text-sm text-slate-400">Search an account, then open it to investigate orders, wallet activity, deposits and support history.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search email, name, user ID or order ID…"
              aria-label="Search customers"
              className="w-full sm:w-96 pl-9 pr-3 py-2 bg-slate-900 border border-slate-800 rounded-md text-sm placeholder:text-slate-600 focus:border-primary focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 text-xs font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} /> Refresh
          </button>
        </div>
      </div>

      {isError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          <span>Could not load customers: {error instanceof Error ? error.message : "Unknown error"}</span>
          <button type="button" onClick={() => refetch()} className="font-semibold underline">Try again</button>
        </div>
      )}

      <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-950/50 text-xs uppercase text-slate-500">
              <tr>
                {["Customer", "Signup", "Orders", "Recognised spend", "Refunded", "Wallet", "Status", ""].map((h) => (
                  <th key={h} className="text-left px-3 py-2 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr><td colSpan={8} className="p-6 text-center text-slate-500"><Loader2 className="inline h-4 w-4 animate-spin" /></td></tr>
              )}
              {rows.map((c: any) => (
                <tr key={c.id} className="border-t border-slate-800 hover:bg-slate-950/40">
                  <td className="px-3 py-2">
                    <div className="text-slate-200">{c.email ?? c.id}</div>
                    <div className="text-[11px] text-slate-500">
                      {c.display_name ? `${c.display_name} · ` : ""}<span className="font-mono">{c.id.slice(0, 8)}</span>
                      {c.last_sign_in_at ? ` · last seen ${new Date(c.last_sign_in_at).toLocaleDateString()}` : ""}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-xs text-slate-500 whitespace-nowrap">{new Date(c.created_at).toLocaleDateString()}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {c.total_orders}
                    <span className="block text-[11px] text-slate-500">{c.completed_orders} paid · {c.open_orders} open</span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-200">{money(c.recognised_spend)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-amber-300/90">{c.total_refunded > 0 ? money(c.total_refunded) : "—"}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(c.wallet_balance)}</td>
                  <td className="px-3 py-2"><Pill value={c.status} /></td>
                  <td className="px-3 py-2">
                    <button onClick={() => setOpenId(c.id)} className="text-xs font-medium text-primary hover:underline">Investigate</button>
                  </td>
                </tr>
              ))}
              {!isLoading && rows.length === 0 && (
                <tr><td colSpan={8} className="p-6 text-center text-slate-500">No customer matches “{q}”.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-800 px-3 py-2 text-xs text-slate-500">
          {q ? `${rows.length} match(es) for “${q}”` : `${rows.length} customer account(s)`} · figures use recognised sales only
        </div>
      </div>

      {openId && <CustomerDrawer userId={openId} onClose={() => setOpenId(null)} onChange={() => refetch()} />}
    </div>
  );
}

function Section({ title, count, children }: { title: string; count?: number | string; children: React.ReactNode }) {
  return (
    <section className="border-t border-slate-800 pt-4">
      <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
        {title}{count != null ? ` (${count})` : ""}
      </div>
      {children}
    </section>
  );
}

function Info({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className="text-sm text-slate-200 break-words">{value}</div>
    </div>
  );
}

function CustomerDrawer({ userId, onClose, onChange }: { userId: string; onClose: () => void; onChange: () => void }) {
  const qc = useQueryClient();
  const detail = useServerFn(getCustomerDetail);
  const adjust = useServerFn(adjustWallet);
  const setStatus = useServerFn(setCustomerStatus);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [statusReason, setStatusReason] = useState("");

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ["admin-customer", userId],
    queryFn: () => detail({ data: { userId } }),
    refetchInterval: 20_000,
    refetchOnWindowFocus: true,
    retry: 2,
  });

  function refreshAll() {
    refetch();
    onChange();
    qc.invalidateQueries({ queryKey: ["admin-customers"] });
  }

  const adjustMut = useMutation({
    mutationFn: () => adjust({ data: { userId, amount: Number(amount), reason: reason.trim() } }),
    onSuccess: () => {
      toast.success("Wallet adjusted");
      setAmount("");
      setReason("");
      refreshAll();
    },
    onError: (e: any) => toast.error(e?.message ?? "Could not adjust the wallet"),
  });

  const statusMut = useMutation({
    mutationFn: (status: "active" | "suspended" | "banned") =>
      setStatus({ data: { userId, status, reason: statusReason.trim() || undefined } }),
    onSuccess: () => {
      toast.success("Account status updated");
      setStatusReason("");
      refreshAll();
    },
    onError: (e: any) => toast.error(e?.message ?? "Could not update the status"),
  });

  const account = data?.account;
  const wallet = data?.wallet;
  const summary = data?.summary;
  const openOrders = (data?.orders ?? []).filter((o: any) => ["pending", "processing"].includes(o.financials?.effectiveStatus));
  const problemOrders = (data?.orders ?? []).filter((o: any) => ["partial", "failed", "cancelled", "refunded"].includes(o.financials?.effectiveStatus));

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Customer investigation"
        className="h-full w-full max-w-3xl overflow-y-auto border-l border-slate-800 bg-slate-900 p-4 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky -top-4 z-10 -mx-4 mb-4 flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/95 px-4 py-3 backdrop-blur sm:-top-6 sm:-mx-6 sm:px-6">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-slate-100">Customer investigation</h2>
            <div className="truncate text-xs text-slate-400">{account?.email ?? userId}</div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-700 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} /> Refresh
            </button>
            <button type="button" onClick={onClose} aria-label="Close customer investigation" className="rounded-md p-2 text-slate-400 hover:bg-slate-800 hover:text-slate-100">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {isError ? (
          <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
            Could not load this customer: {error instanceof Error ? error.message : "Unknown error"}{" "}
            <button type="button" onClick={() => refetch()} className="font-semibold underline">Try again</button>
          </div>
        ) : isLoading || !data || !account ? (
          <div className="flex items-center gap-2 text-sm text-slate-400"><Loader2 className="h-4 w-4 animate-spin" /> Loading customer data…</div>
        ) : (
          <div className="space-y-4 text-sm">
            {/* Investigation signals */}
            <div className="grid gap-2 sm:grid-cols-2">
              {account.status !== "active" && (
                <div className="flex items-start gap-2 rounded-lg border border-red-800/60 bg-red-950/30 p-3 text-xs text-red-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Account is {account.status}. This blocks login and new orders.
                </div>
              )}
              {!account.email_confirmed && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-800/60 bg-amber-950/30 p-3 text-xs text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Email address is not verified.
                </div>
              )}
              {openOrders.length > 0 && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-800/60 bg-amber-950/30 p-3 text-xs text-amber-200">
                  <Receipt className="mt-0.5 h-4 w-4 shrink-0" /> {openOrders.length} order(s) still open with the supplier.
                </div>
              )}
              {problemOrders.length > 0 && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-800/60 bg-amber-950/30 p-3 text-xs text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {problemOrders.length} partial, cancelled, failed or refunded order(s).
                </div>
              )}
            </div>

            {/* Account */}
            <Section title="Account">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Info label="Email" value={account.email ?? "—"} />
                <Info label="Display name" value={account.display_name ?? "—"} />
                <Info label="User ID" value={<span className="font-mono text-xs">{account.id}</span>} />
                <Info label="Signup" value={when(account.created_at)} />
                <Info label="Last sign-in" value={when(account.last_sign_in_at)} />
                <Info label="Email verified" value={account.email_confirmed ? when(account.email_confirmed_at) : "No"} />
                <Info label="Login method" value={(account.providers?.length ? account.providers : [account.provider]).filter(Boolean).join(", ") || "—"} />
                <Info label="Account status" value={<Pill value={account.status} />} />
                <Info label="Display currency" value={account.display_currency ?? "NGN"} />
              </div>
              {account.notes && (
                <div className="mt-3 rounded-md border border-slate-800 bg-slate-950 p-2 text-xs text-slate-300 whitespace-pre-wrap">{account.notes}</div>
              )}
              <p className="mt-2 text-[11px] text-slate-500">Passwords and authentication tokens are never shown here.</p>
            </Section>

            {/* Wallet */}
            <Section title="Wallet">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                  <div className="text-xs text-slate-500">Current balance</div>
                  <div className="mt-1 text-2xl font-semibold text-slate-100">{money(wallet?.balance ?? 0)}</div>
                  <div className="text-[11px] text-slate-500">Updated {when(wallet?.updated_at)}</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                  <div className="text-xs text-slate-500">Lifetime recognised spend</div>
                  <div className="mt-1 text-xl font-semibold text-emerald-300">{money(summary?.revenue ?? 0)}</div>
                  <div className="text-[11px] text-slate-500">{summary?.recognisedCount ?? 0} recognised order(s) of {summary?.orderCount ?? 0}</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                  <div className="text-xs text-slate-500">Refunds returned</div>
                  <div className="mt-1 text-xl font-semibold text-amber-300">{money(summary?.refundedAmount ?? 0)}</div>
                  <div className="text-[11px] text-slate-500">{summary?.counts?.cancelled ?? 0} cancelled · {summary?.counts?.refunded ?? 0} refunded</div>
                </div>
              </div>

              <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase text-slate-400"><Wallet className="h-3.5 w-3.5" /> Adjust wallet</div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    type="number"
                    step="0.01"
                    placeholder="Amount (negative deducts)"
                    aria-label="Wallet adjustment amount"
                    className="w-full rounded border border-slate-800 bg-slate-900 px-3 py-2 text-sm"
                  />
                  <input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Reason (required, min 3 chars)"
                    aria-label="Wallet adjustment reason"
                    className="w-full rounded border border-slate-800 bg-slate-900 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="button"
                  disabled={adjustMut.isPending || !amount || !reason.trim() || Number(amount) === 0 || reason.trim().length < 3}
                  onClick={() => adjustMut.mutate()}
                  className="mt-2 w-full rounded bg-slate-100 px-3 py-2 text-sm font-medium text-slate-900 disabled:opacity-40"
                >
                  {adjustMut.isPending ? "Applying…" : "Apply wallet adjustment"}
                </button>
                <p className="mt-1 text-[11px] text-slate-500">Every manual adjustment creates a wallet transaction and an audit log entry.</p>
              </div>
            </Section>

            {/* Account status */}
            <Section title="Account status">
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={statusMut.isPending}
                    onClick={() => statusMut.mutate("active")}
                    className="flex-1 rounded bg-slate-800 px-3 py-2 text-sm hover:bg-slate-700 disabled:opacity-50"
                  >Set active</button>
                  <button
                    type="button"
                    disabled={statusMut.isPending}
                    onClick={() => statusMut.mutate("suspended")}
                    className="flex-1 rounded border border-amber-800 bg-amber-900/40 px-3 py-2 text-sm hover:bg-amber-900/60 disabled:opacity-50"
                  >Suspend</button>
                  <button
                    type="button"
                    disabled={statusMut.isPending}
                    onClick={() => statusMut.mutate("banned")}
                    className="flex-1 rounded border border-red-800 bg-red-900/40 px-3 py-2 text-sm hover:bg-red-900/60 disabled:opacity-50"
                  >Ban</button>
                </div>
                <input
                  value={statusReason}
                  onChange={(e) => setStatusReason(e.target.value)}
                  placeholder="Reason / note for this status change (optional)"
                  className="mt-2 w-full rounded border border-slate-800 bg-slate-900 px-3 py-2 text-sm"
                />
              </div>
            </Section>

            {/* Orders */}
            <Section title="Orders" count={data.orders.length}>
              {data.orders.length === 0 ? (
                <div className="rounded border border-slate-800 p-3 text-slate-500">No orders yet.</div>
              ) : (
                <div className="space-y-2">
                  {data.orders.map((o: any) => {
                    const f = o.financials;
                    return (
                      <div key={o.id} className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-medium text-slate-100 break-words">{o.service_platform ? `${o.service_platform} · ` : ""}{o.service_name}</div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                              <span className="font-mono">{o.id.slice(0, 8)}</span>
                              <span>{when(o.created_at)}</span>
                              <span>Qty {Number(o.quantity).toLocaleString()}{o.remains != null ? ` · ${Number(o.remains).toLocaleString()} not delivered` : ""}</span>
                              {o.provider && <span>Supplier: {o.provider}{o.provider_order_id ? ` #${o.provider_order_id}` : ""}</span>}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Pill value={f?.effectiveStatus ?? o.status} />
                            <a
                              href={`/control-panel/orders?order=${encodeURIComponent(o.id)}`}
                              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                            >
                              Open order <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs sm:grid-cols-5">
                          <div><span className="text-slate-500">Paid:</span> <span className="text-slate-200">{money(o.price)}</span></div>
                          <div><span className="text-slate-500">Refunded:</span> <span className="text-amber-300">{money(f?.refundedAmount ?? o.refunded_amount)}</span></div>
                          <div><span className="text-slate-500">Recognised:</span> <span className="text-slate-200">{money(f?.recognisedRevenue ?? 0)}</span></div>
                          <div><span className="text-slate-500">Cost:</span> <span className="text-amber-300">{f?.costKnown ? money(f.supplierCost) : "not recorded"}</span></div>
                          <div><span className="text-slate-500">Profit:</span> <span className={f?.profit != null && f.profit > 0 ? "text-emerald-300" : "text-slate-300"}>{f?.costKnown ? money(f?.profit ?? 0) : "—"}</span></div>
                        </div>
                        <div className="mt-1 break-all text-[11px] text-slate-500">Link: {o.link}</div>
                        {o.provider_status && o.provider_status !== o.status && (
                          <div className="mt-0.5 text-[11px] text-slate-500">Supplier status: {o.provider_status}</div>
                        )}
                        {o.error_message && (
                          <div className="mt-1 rounded border border-red-900/50 bg-red-950/20 px-2 py-1 text-[11px] text-red-300 whitespace-pre-wrap">{o.error_message}</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Section>

            {/* Wallet transactions */}
            <Section title="Wallet transactions" count={data.transactions.length}>
              {data.transactions.length === 0 ? (
                <div className="rounded border border-slate-800 p-3 text-slate-500">No wallet transactions yet.</div>
              ) : (
                <div className="max-h-72 overflow-auto rounded-lg border border-slate-800">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-slate-950 text-slate-500">
                      <tr>
                        <th className="px-2 py-1.5 text-left">Date</th>
                        <th className="px-2 py-1.5 text-left">Type</th>
                        <th className="px-2 py-1.5 text-right">Amount</th>
                        <th className="px-2 py-1.5 text-left">Description</th>
                        <th className="px-2 py-1.5 text-left">Order / deposit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.transactions.map((t: any) => (
                        <tr key={t.id} className="border-t border-slate-800 align-top">
                          <td className="whitespace-nowrap px-2 py-1.5 text-slate-500">{when(t.created_at)}</td>
                          <td className="px-2 py-1.5">
                            <span className={`rounded px-1.5 py-0.5 ${t.type === "credit" ? "bg-emerald-950 text-emerald-300" : "bg-red-950 text-red-300"}`}>{t.type}</span>
                          </td>
                          <td className="whitespace-nowrap px-2 py-1.5 text-right tabular-nums">{money(t.amount)}</td>
                          <td className="px-2 py-1.5 text-slate-300">{t.description}</td>
                          <td className="px-2 py-1.5 font-mono text-slate-500">
                            {t.related_order_id ? (
                              <a href={`/control-panel/orders?order=${encodeURIComponent(t.related_order_id)}`} className="text-primary hover:underline">{String(t.related_order_id).slice(0, 8)}</a>
                            ) : t.related_funding_id ? String(t.related_funding_id).slice(0, 8) : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Section>

            {/* Deposits */}
            <Section title="Deposits & payments" count={data.funding.length + data.paystackPayments.length}>
              {data.funding.length === 0 && data.paystackPayments.length === 0 ? (
                <div className="rounded border border-slate-800 p-3 text-slate-500">No deposits or payment attempts.</div>
              ) : (
                <div className="space-y-3">
                  {data.funding.length > 0 && (
                    <div className="overflow-x-auto rounded-lg border border-slate-800">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-950 text-slate-500">
                          <tr>
                            <th className="px-2 py-1.5 text-left">Requested</th>
                            <th className="px-2 py-1.5 text-left">Method</th>
                            <th className="px-2 py-1.5 text-right">Amount</th>
                            <th className="px-2 py-1.5 text-left">Reference</th>
                            <th className="px-2 py-1.5 text-left">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.funding.map((f: any) => (
                            <tr key={f.id} className="border-t border-slate-800">
                              <td className="whitespace-nowrap px-2 py-1.5 text-slate-500">{when(f.created_at)}</td>
                              <td className="px-2 py-1.5 capitalize text-slate-300">{String(f.method).replace("_", " ")}</td>
                              <td className="px-2 py-1.5 text-right tabular-nums">{money(f.amount)}</td>
                              <td className="px-2 py-1.5 font-mono text-slate-400 break-all">{f.reference ?? "—"}</td>
                              <td className="px-2 py-1.5"><Pill value={f.status} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {data.paystackPayments.length > 0 && (
                    <div className="overflow-x-auto rounded-lg border border-slate-800">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-950 text-slate-500">
                          <tr>
                            <th className="px-2 py-1.5 text-left">Created</th>
                            <th className="px-2 py-1.5 text-right">Amount</th>
                            <th className="px-2 py-1.5 text-left">Reference</th>
                            <th className="px-2 py-1.5 text-left">Status</th>
                            <th className="px-2 py-1.5 text-left">Channel</th>
                            <th className="px-2 py-1.5 text-left">Paid</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.paystackPayments.map((p: any) => (
                            <tr key={p.id} className="border-t border-slate-800">
                              <td className="whitespace-nowrap px-2 py-1.5 text-slate-500">{when(p.created_at)}</td>
                              <td className="px-2 py-1.5 text-right tabular-nums">{money(p.amount)}</td>
                              <td className="px-2 py-1.5 font-mono text-slate-400 break-all">{p.reference}</td>
                              <td className="px-2 py-1.5"><Pill value={p.status} />{p.gateway_response && <div className="mt-0.5 text-[10px] text-slate-500">{p.gateway_response}</div>}</td>
                              <td className="px-2 py-1.5 text-slate-400">{p.channel ?? "—"}</td>
                              <td className="whitespace-nowrap px-2 py-1.5 text-slate-500">{when(p.paid_at)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </Section>

            {/* Support */}
            <Section title="Support tickets" count={data.tickets.length}>
              {data.tickets.length === 0 ? (
                <div className="rounded border border-slate-800 p-3 text-slate-500">No support tickets.</div>
              ) : (
                <div className="space-y-2">
                  {data.tickets.map((t: any) => (
                    <div key={t.id} className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <LifeBuoy className="h-4 w-4 text-slate-500" />
                          <span className="font-medium text-slate-200">{t.subject}</span>
                          <span className="font-mono text-[11px] text-slate-500">{t.reference}</span>
                        </div>
                        <Pill value={t.status} />
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500">
                        {t.category} · opened {when(t.created_at)}{t.order_id ? ` · order ${String(t.order_id).slice(0, 8)}` : ""}
                      </div>
                      {t.messages?.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {t.messages.map((m: any) => (
                            <div key={m.id} className={`rounded px-2 py-1 text-xs ${m.author_role === "support" ? "bg-emerald-950/30 text-emerald-200" : "bg-slate-900 text-slate-300"}`}>
                              <span className="font-semibold capitalize">{m.author_role}</span>
                              <span className="text-slate-500"> · {when(m.created_at)}</span>
                              <div className="whitespace-pre-wrap">{m.body}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Section>

            {data.loyalty && (
              <Section title="Loyalty">
                <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs sm:grid-cols-4">
                  <Info label="Current level" value={data.loyalty.current_level_code ?? "—"} />
                  <Info label="Highest level" value={data.loyalty.highest_level_code ?? "—"} />
                  <Info label="Eligible spend" value={money(data.loyalty.eligible_spend_ngn ?? 0)} />
                  <Info label="Last upgrade" value={when(data.loyalty.last_upgrade_at)} />
                </div>
              </Section>
            )}

            <div className="border-t border-slate-800 pt-3 text-[11px] text-slate-600">
              Snapshot generated {when(data.generatedAt)} · data refreshes automatically every 20 seconds.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
