import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { fetchMyWallet, walletQueryKey } from "@/lib/wallet-client";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  CreditCard,
  Info,
  LifeBuoy,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { useCurrency } from "@/components/CurrencyProvider";
import { getPaystackStatus, initPaystack, verifyPaystack } from "@/lib/paystack.functions";
import {
  cleanPaystackReference,
  paystackPaymentStatusLabel,
  validateFundingAmount,
} from "@/lib/paystack/paystack-rules";
import { walletFundingFromTransaction } from "@/lib/wallet-funding";

export const Route = createFileRoute("/_authenticated/wallet")({
  head: () => ({ meta: [{ title: "Wallet | AuraBoost" }] }),
  component: WalletPage,
});

type Notice = {
  tone: "success" | "pending" | "error" | "info";
  title: string;
  text?: string;
  details?: { label: string; value: string }[];
};

const QUICK_AMOUNTS = [1000, 2000, 5000, 10000];

const NOTICE_STYLES: Record<Notice["tone"], string> = {
  success: "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200",
  pending: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200",
  error: "border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200",
  info: "border-primary/30 bg-primary-light text-primary-dark dark:border-primary/40 dark:bg-primary-light dark:text-primary-dark",
};

/**
 * Wallet overview and Paystack funding.
 *
 * Funding starts on the server with a saved payment row. Paystack then takes
 * the customer to its checkout page. When the customer returns, the payment is
 * verified directly with Paystack and the database credits the wallet once.
 */
function WalletPage() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const { format, currency, settlementCurrency } = useCurrency();

  const statusFn = useServerFn(getPaystackStatus);
  const initFn = useServerFn(initPaystack);
  const verifyFn = useServerFn(verifyPaystack);

  const { data: paystackStatus, isLoading: statusLoading } = useQuery({
    queryKey: ["paystackStatus"],
    queryFn: () => statusFn({}),
    staleTime: 60_000,
  });

  const {
    data: wallet,
    isLoading: walletLoading,
    isError: walletError,
    refetch: refetchWallet,
  } = useQuery({
    queryKey: walletQueryKey(user.id),
    queryFn: () => fetchMyWallet(user.id),
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });

  const {
    data: txns = [],
    isLoading: txLoading,
    isError: txError,
    error: txErrorValue,
    refetch: refetchTransactions,
  } = useQuery({
    queryKey: ["transactions", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data ?? [];
    },
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });

  const { data: payments = [] } = useQuery({
    queryKey: ["paystackPayments", user.id],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("paystack_payments")
        .select("reference,amount,currency,status,paid_at,created_at,channel")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data ?? [];
    },
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });

  // Show a loading or error state until the real wallet row has arrived. Never
  // render ₦0.00 for a customer whose stored balance is different.
  const walletReady = Boolean(wallet) && !walletLoading && !walletError;
  const balance = walletReady ? Number(wallet?.balance ?? 0) : null;
  const [amount, setAmount] = useState("1000");
  const [starting, setStarting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const handledReturn = useRef(false);
  const verifyingRef = useRef(false);
  const shownFundingRefs = useRef<Set<string>>(new Set());

  const fundingSuccessNotice = useCallback(
    (details: { amount: number; reference: string; paidAt: string }): Notice => ({
      tone: "success",
      title: "Wallet funded successfully",
      details: [
        { label: "Amount received", value: format(details.amount, "NGN") },
        { label: "Transaction status", value: "Successful" },
        { label: "Transaction reference", value: details.reference },
        { label: "Date and time", value: new Date(details.paidAt).toLocaleString() },
      ],
    }),
    [format],
  );

  // Live updates: the webhook can settle a payment while this page is open.
  useEffect(() => {
    const invalidate = () => {
      qc.invalidateQueries({ queryKey: ["wallet", user.id] });
      qc.invalidateQueries({ queryKey: ["transactions", user.id] });
      qc.invalidateQueries({ queryKey: ["paystackPayments", user.id] });
      qc.invalidateQueries({ queryKey: ["dashboardStats", user.id] });
    };

    const channel = supabase
      .channel(`wallet-funding-${user.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "transactions", filter: `user_id=eq.${user.id}` },
        (payload) => {
          invalidate();
          // The return-from-Paystack verification already shows this notice.
          if (verifyingRef.current) return;
          const details = walletFundingFromTransaction(payload.new as any);
          if (!details) return;
          const key = details.reference === "—" ? `${details.amount}-${details.paidAt}` : details.reference;
          if (shownFundingRefs.current.has(key)) return;
          shownFundingRefs.current.add(key);
          setNotice(fundingSuccessNotice(details));
          toast.success("Wallet funded successfully");
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "wallets", filter: `user_id=eq.${user.id}` },
        invalidate,
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [qc, user.id, fundingSuccessNotice]);

  // Return from Paystack: verify with the server, then refresh balance and history.
  useEffect(() => {
    if (handledReturn.current) return;
    handledReturn.current = true;

    const params = new URLSearchParams(window.location.search);
    const rawRef = params.get("reference") || params.get("trxref") || "";
    const paymentParam = params.get("payment") || "";
    const reference = cleanPaystackReference(rawRef);

    const clearQuery = () => {
      const next = new URLSearchParams(window.location.search);
      next.delete("reference");
      next.delete("trxref");
      next.delete("payment");
      const qs = next.toString();
      window.history.replaceState({}, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
    };

    const refresh = () => {
      qc.invalidateQueries({ queryKey: ["wallet", user.id] });
      qc.invalidateQueries({ queryKey: ["transactions", user.id] });
      qc.invalidateQueries({ queryKey: ["dashboardStats", user.id] });
    };

    if (!reference) {
      if (paymentParam === "missing") {
        setNotice({
          tone: "error",
          title: "Payment reference missing",
          text: "We could not find a payment reference in the return link. If money left your account, contact support with your bank or Paystack receipt.",
        });
      } else if (paymentParam === "unavailable") {
        setNotice({
          tone: "error",
          title: "Online funding is unavailable",
          text: "The payment service is not connected right now. Your wallet was not charged.",
        });
      } else if (paymentParam === "failed") {
        setNotice({
          tone: "error",
          title: "Payment not completed",
          text: "Paystack did not confirm this payment, so your wallet was not credited.",
        });
      }
      if (paymentParam) clearQuery();
      return;
    }

    let active = true;
    (async () => {
      verifyingRef.current = true;
      setVerifying(true);
      const toastId = toast.loading("Confirming your Paystack payment…");
      try {
        const result = await verifyFn({ data: { reference } });
        if (!active) return;
        if (result.status === "success" && (result.credited || result.alreadyCredited)) {
          shownFundingRefs.current.add(result.reference);
          setNotice(
            fundingSuccessNotice({
              amount: Number(result.amount),
              reference: result.reference,
              paidAt: result.paidAt ?? new Date().toISOString(),
            }),
          );
          toast.success("Wallet funded successfully", { id: toastId });
        } else if (result.status === "pending") {
          setNotice({
            tone: "pending",
            title: "Payment is still pending",
            text: "Paystack has not confirmed this payment yet. Your wallet will update automatically when it does.",
          });
          toast.message("Payment still pending", { id: toastId });
        } else {
          setNotice({
            tone: "error",
            title: "Payment not completed",
            text: `Paystack reported: ${result.status}. No money was added to your wallet. Reference: ${result.reference}`,
          });
          toast.error("Payment was not completed", { id: toastId });
        }
      } catch (error: any) {
        if (!active) return;
        const message = error instanceof Error ? error.message : "Could not confirm this payment right now.";
        setNotice({
          tone: "error",
          title: "Payment confirmation problem",
          text: `${message} If money left your account, keep reference ${reference} and contact support.`,
        });
        toast.error(message, { id: toastId });
      } finally {
        verifyingRef.current = false;
        if (active) {
          setVerifying(false);
          refresh();
          clearQuery();
        }
      }
    })();

    return () => {
      active = false;
    };
    // This effect runs once for the return link. User and helpers are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function startPayment(event: React.FormEvent) {
    event.preventDefault();
    const check = validateFundingAmount(amount);
    if (!check.ok) {
      toast.error(check.error);
      return;
    }
    setStarting(true);
    setNotice(null);
    try {
      const result = await initFn({ data: { amount: check.amount } });
      if (!result?.authorization_url) throw new Error("Paystack did not return a checkout link.");
      window.location.assign(result.authorization_url);
    } catch (error: any) {
      setStarting(false);
      toast.error(error instanceof Error ? error.message : "Could not start Paystack payment.");
    }
  }

  return (
    <div className="space-y-6 animate-float-up sm:space-y-8">
      <div>
        <h1 className="text-2xl font-black sm:text-3xl">Wallet</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Fund your wallet with Paystack, then see your balance and recent transactions here.
        </p>
      </div>

      {notice && (
        <div
          role={notice.tone === "error" ? "alert" : "status"}
          className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${NOTICE_STYLES[notice.tone]}`}
        >
          {notice.tone === "success" ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          ) : notice.tone === "pending" ? (
            <Clock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          )}
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-bold">{notice.title}</p>
            {notice.text && <p className="break-words leading-6">{notice.text}</p>}
            {notice.details && (
              <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
                {notice.details.map((item) => (
                  <div key={item.label} className="min-w-0">
                    <dt className="text-[11px] font-semibold uppercase tracking-wider opacity-75">{item.label}</dt>
                    <dd className="break-all font-semibold">{item.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
      )}

      <div className="rounded-3xl bg-primary p-6 text-primary-foreground shadow-xl shadow-primary/25 sm:p-8">
        <div className="flex items-center gap-3">
          <Wallet className="h-5 w-5" aria-hidden="true" />
          <span className="text-sm font-bold uppercase tracking-wider opacity-90">Current balance</span>
        </div>
        <div className="mt-3 break-words text-4xl font-black tabular-nums sm:text-5xl">
          {walletLoading ? (
            <span className="inline-block h-10 w-40 max-w-full animate-pulse rounded-xl bg-white/25 align-middle" aria-label="Loading wallet balance" />
          ) : walletError || balance == null ? (
            "—"
          ) : (
            format(balance)
          )}
        </div>
        {walletError && (
          <p role="alert" className="mt-2 text-xs font-semibold">
            We could not load your wallet balance right now.{" "}
            <button type="button" onClick={() => void refetchWallet()} className="underline underline-offset-2">
              Try again
            </button>
          </p>
        )}
        <p className="mt-2 text-xs opacity-90">
          Held in {settlementCurrency}
          {currency !== settlementCurrency ? ` · shown in ${currency} at today's display rate` : ""}. Charges settle in{" "}
          {settlementCurrency}.
        </p>
      </div>

      <div className="rounded-3xl border border-border bg-card p-5 sm:p-6">
        {statusLoading ? (
          <div className="space-y-3" aria-hidden="true">
            <div className="h-5 w-40 animate-pulse rounded bg-secondary" />
            <div className="h-11 w-full animate-pulse rounded-xl bg-secondary" />
            <div className="h-12 w-full animate-pulse rounded-xl bg-secondary sm:w-56" />
          </div>
        ) : paystackStatus?.enabled ? (
          <form onSubmit={startPayment} className="space-y-4">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-light text-primary-dark">
                <CreditCard className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="font-bold">Add funds with Paystack</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Enter the amount in Naira. Paystack opens a secure checkout page for card, bank or transfer payment.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="wallet-amount" className="block text-sm font-semibold">
                Amount ({settlementCurrency})
              </label>
              <div className="flex items-center overflow-hidden rounded-xl border border-border bg-background focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
                <span className="pl-3 text-sm font-bold text-muted-foreground" aria-hidden="true">
                  ₦
                </span>
                <input
                  id="wallet-amount"
                  name="amount"
                  type="number"
                  inputMode="decimal"
                  min={paystackStatus.minAmount}
                  max={paystackStatus.maxAmount}
                  step="100"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  className="h-11 min-w-0 flex-1 bg-transparent px-2 text-base font-semibold outline-none"
                  aria-describedby="wallet-amount-help"
                  required
                />
              </div>
              <p id="wallet-amount-help" className="text-xs text-muted-foreground">
                Minimum {format(paystackStatus.minAmount, "NGN")}. The exact Naira amount is credited after Paystack
                confirms your payment.
              </p>
            </div>

            <div className="flex flex-wrap gap-2" role="group" aria-label="Quick amounts">
              {QUICK_AMOUNTS.map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setAmount(String(value))}
                  aria-pressed={amount === String(value)}
                  className={`h-11 rounded-xl border px-3.5 text-sm font-semibold tabular-nums transition-colors ${
                    amount === String(value)
                      ? "border-primary bg-primary-light text-primary-dark"
                      : "border-border bg-card hover:bg-secondary"
                  }`}
                >
                  {format(value, "NGN")}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <button
                type="submit"
                disabled={starting || verifying}
                className="btn-primary h-12 w-full px-5 text-sm sm:w-auto"
              >
                {starting ? "Opening Paystack…" : "Continue to Paystack"}
              </button>
              <Link to="/tickets" className="btn-secondary h-11 px-4 text-sm">
                <LifeBuoy className="h-4 w-4" aria-hidden="true" /> Payment help
              </Link>
            </div>

            <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              AuraBoost never sees or stores your card details. Paystack handles the payment and sends you back here
              automatically. Your wallet updates only after Paystack confirms the payment.
            </p>
          </form>
        ) : (
          <div className="space-y-4">
            <div
              role="status"
              className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <div className="space-y-1.5">
                <p className="font-bold">Online funding is not available right now</p>
                <p className="leading-6">
                  The payment service is not connected on the server yet. Your balance and transaction history are
                  unchanged, and you can keep placing orders while your balance lasts.
                </p>
                <p className="leading-6">
                  Need to add funds or check a past payment? Open a support ticket and include the payment reference.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/tickets" className="btn-primary h-11 px-4 text-sm">
                <LifeBuoy className="h-4 w-4" aria-hidden="true" /> Open a support ticket
              </Link>
              <Link to="/contact" className="btn-secondary h-11 px-4 text-sm">
                Contact form
              </Link>
            </div>
          </div>
        )}
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
          AuraBoost does not ask customers to send card details, passwords or one-time codes. Never share them with
          anyone.
        </p>
      </div>

      <div className="rounded-3xl border border-border bg-card">
        <div className="border-b border-border p-5">
          <h2 className="font-bold">Transactions</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Latest 20 wallet entries. Amounts convert for display only.
          </p>
        </div>
        {txLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="h-14 animate-pulse rounded-xl bg-secondary" />
            ))}
          </div>
        ) : txError ? (
          <div role="alert" className="p-5 text-sm text-red-700 dark:text-red-300">
            We could not load your transactions right now.{" "}
            {txErrorValue instanceof Error ? `(${txErrorValue.message}) ` : ""}
            <button type="button" onClick={() => void refetchTransactions()} className="font-bold underline underline-offset-2">
              Try again
            </button>
          </div>
        ) : txns.length ? (
          <div className="divide-y divide-border">
            {txns.map((t: any) => {
              const credit = t.type === "credit";
              return (
                <div
                  key={t.id}
                  className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 p-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center"
                >
                  <div
                    className={`grid h-10 w-10 place-items-center rounded-xl ${
                      credit
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300"
                    }`}
                  >
                    {credit ? (
                      <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="break-words text-sm font-semibold">
                      {t.description || (credit ? "Wallet credit" : "Wallet charge")}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                      <span>{new Date(t.created_at).toLocaleString()}</span>
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        Successful
                      </span>
                    </div>
                  </div>
                  <div
                    className={`col-span-2 pl-[3.25rem] text-sm font-black tabular-nums sm:col-span-1 sm:pl-0 sm:text-right ${
                      credit ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300"
                    }`}
                  >
                    {credit ? "+" : "−"}
                    {format(Math.abs(Number(t.amount ?? 0)), "NGN")}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-8 text-center text-sm text-muted-foreground">No transactions yet.</div>
        )}
      </div>

      <div className="rounded-3xl border border-border bg-card">
        <div className="border-b border-border p-5">
          <h2 className="font-bold">Paystack payments</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Successful, pending and failed payment records.
          </p>
        </div>
        {payments.length ? (
          <div className="divide-y divide-border">
            {payments.map((p: any) => {
              const statusLabel = paystackPaymentStatusLabel(p.status);
              const statusTone =
                statusLabel === "Successful"
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                  : statusLabel === "Failed"
                    ? "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300"
                    : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300";
              return (
                <div
                  key={p.reference}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 p-4 sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-black tabular-nums">{format(Number(p.amount ?? 0), "NGN")}</div>
                    <div className="mt-0.5 break-all text-[11px] text-muted-foreground">
                      Ref: {p.reference}
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground">
                      {new Date(p.paid_at ?? p.created_at).toLocaleString()}
                    </div>
                  </div>
                  <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${statusTone}`}>
                    {statusLabel}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-8 text-center text-sm text-muted-foreground">No Paystack payments yet.</div>
        )}
      </div>
    </div>
  );
}
