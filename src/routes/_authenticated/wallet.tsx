import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ArrowDownLeft, ArrowUpRight, Info, LifeBuoy, Wallet } from "lucide-react";
import { useCurrency } from "@/components/CurrencyProvider";

export const Route = createFileRoute("/_authenticated/wallet")({
  head: () => ({ meta: [{ title: "Wallet | AuraBoost" }] }),
  component: WalletPage,
});

/**
 * Wallet overview.
 *
 * Wallet funding is ON HOLD: self-serve card and bank top-up stay switched off
 * until payment gateway keys are ready. This page never promises a live
 * deposit method. It shows the real balance and transaction history and points
 * funding questions to a support ticket.
 */
function WalletPage() {
  const { user } = Route.useRouteContext();
  const { format, currency, settlementCurrency } = useCurrency();

  const { data: wallet } = useQuery({
    queryKey: ["wallet", user.id],
    queryFn: async () => {
      const { data } = await supabase.from("wallets").select("balance").eq("user_id", user.id).maybeSingle();
      return { balance: Number(data?.balance ?? 0) };
    },
  });

  const { data: txns = [], isLoading: txLoading, isError: txError, error: txErrorValue } = useQuery({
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
  });

  const balance = Number(wallet?.balance ?? 0);

  return (
    <div className="space-y-6 animate-float-up sm:space-y-8">
      <div>
        <h1 className="text-2xl font-black sm:text-3xl">Wallet</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your balance, funding status and recent wallet transactions.
        </p>
      </div>

      <div className="rounded-3xl bg-primary p-6 text-primary-foreground shadow-xl shadow-primary/25 sm:p-8">
        <div className="flex items-center gap-3">
          <Wallet className="h-5 w-5" aria-hidden="true" />
          <span className="text-sm font-bold uppercase tracking-wider opacity-90">Current balance</span>
        </div>
        <div className="mt-3 break-words text-4xl font-black tabular-nums sm:text-5xl">{format(balance)}</div>
        <p className="mt-2 text-xs opacity-90">
          Held in {settlementCurrency}
          {currency !== settlementCurrency ? ` · shown in ${currency} at today's display rate` : ""}. Charges settle in{" "}
          {settlementCurrency}.
        </p>
      </div>

      <div className="space-y-4 rounded-3xl border border-border bg-card p-5 sm:p-6">
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div className="space-y-1.5">
            <p className="font-bold">Wallet funding is paused</p>
            <p className="leading-6">
              Self-serve card and bank deposits are switched off while payment setup is completed. Your existing
              balance and transaction history are unchanged, and you can keep placing orders while your balance lasts.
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
        <p className="text-xs leading-relaxed text-muted-foreground">
          AuraBoost does not ask customers to send card details, passwords or one-time codes. Never share them with
          anyone.
        </p>
      </div>

      <div className="rounded-3xl border border-border bg-card">
        <div className="border-b border-border p-5">
          <h2 className="font-bold">Transactions</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Latest 20 wallet entries. Amounts convert for display only.</p>
        </div>
        {txLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="h-14 animate-pulse rounded-xl bg-secondary" />
            ))}
          </div>
        ) : txError ? (
          <div role="alert" className="p-5 text-sm text-red-700 dark:text-red-300">
            We could not load your transactions right now. Refresh the page to try again.
            {txErrorValue instanceof Error ? ` (${txErrorValue.message})` : ""}
          </div>
        ) : txns.length ? (
          <div className="divide-y divide-border">
            {txns.map((t: any) => {
              const credit = t.type === "credit";
              return (
                <div key={t.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 p-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
                  <div
                    className={`grid h-10 w-10 place-items-center rounded-xl ${
                      credit ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" : "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300"
                    }`}
                  >
                    {credit ? <ArrowDownLeft className="h-4 w-4" aria-hidden="true" /> : <ArrowUpRight className="h-4 w-4" aria-hidden="true" />}
                  </div>
                  <div className="min-w-0">
                    <div className="break-words text-sm font-semibold">{t.description || (credit ? "Wallet credit" : "Wallet charge")}</div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground">{new Date(t.created_at).toLocaleString()}</div>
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
    </div>
  );
}
