import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Wallet, Loader2, ArrowDownLeft, ArrowUpRight, Info } from "lucide-react";
import { getPaystackStatus, initPaystack, verifyPaystack } from "@/lib/paystack.functions";

export const Route = createFileRoute("/_authenticated/wallet")({
  head: () => ({ meta: [{ title: "Add Funds | AuraBoost" }] }),
  component: WalletPage,
});

const QUICK_AMOUNTS = [1000, 5000, 10000, 20000, 50000, 100000];

function WalletPage() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const verify = useServerFn(verifyPaystack);
  const init = useServerFn(initPaystack);
  const paystackStatus = useServerFn(getPaystackStatus);

  const [amount, setAmount] = useState<string>("");
  const [loading, setLoading] = useState(false);

  const { data: fundingStatus, isLoading: statusLoading } = useQuery({
    queryKey: ["paystack-status"],
    queryFn: () => paystackStatus({}),
    staleTime: 60_000,
  });
  const onlineFundingEnabled = Boolean(fundingStatus?.enabled);

  // Handle a Paystack return only when the funding feature is active.
  useEffect(() => {
    if (!onlineFundingEnabled) return;
    const url = new URL(window.location.href);
    const ref = url.searchParams.get("paystack") || url.searchParams.get("reference") || url.searchParams.get("trxref");
    if (!ref || ref === "1") { url.searchParams.delete("paystack"); return; }
    url.searchParams.delete("paystack");
    url.searchParams.delete("reference");
    url.searchParams.delete("trxref");
    window.history.replaceState({}, "", url.pathname + (url.search || ""));
    (async () => {
      const t = toast.loading("Verifying your Paystack payment…");
      try {
        const res = await verify({ data: { reference: ref } });
        toast.dismiss(t);
        if (res.credited) {
          toast.success(`Wallet credited with ₦${res.amount?.toLocaleString()}`);
          qc.invalidateQueries({ queryKey: ["wallet"] });
          qc.invalidateQueries({ queryKey: ["transactions"] });
        } else {
          toast.error(`Payment status: ${res.status}`);
        }
      } catch (e) {
        toast.dismiss(t);
        toast.error(e instanceof Error ? e.message : "Verification failed");
      }
    })();
  }, [onlineFundingEnabled, verify, qc]);

  const { data: wallet } = useQuery({
    queryKey: ["wallet", user.id],
    queryFn: async () => {
      const { data } = await supabase.from("wallets").select("balance").eq("user_id", user.id).maybeSingle();
      return { balance: Number(data?.balance ?? 0) };
    },
  });

  const { data: txns = [] } = useQuery({
    queryKey: ["transactions", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("transactions").select("*")
        .eq("user_id", user.id).order("created_at", { ascending: false }).limit(20);
      if (error) throw error;
      return data;
    },
  });

  async function pay() {
    if (!onlineFundingEnabled) {
      toast.error("Online card funding is temporarily unavailable.");
      return;
    }
    const amt = Number(amount);
    if (!amt || amt < 100) return toast.error("Minimum funding is ₦100");
    setLoading(true);
    try {
      const callbackUrl = `${window.location.origin}/wallet?paystack=1`;
      const res = await init({ data: { amount: amt, callbackUrl } });
      window.location.href = res.authorization_url;
    } catch (e) {
      setLoading(false);
      toast.error(e instanceof Error ? e.message : "Could not start Paystack payment");
    }
  }

  return (
    <div className="space-y-8 animate-float-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black">Add Funds</h1>
        <p className="text-muted-foreground mt-1">View your wallet, funding options and transaction history.</p>
      </div>

      <div className="rounded-3xl bg-[#FF6A00] p-6 sm:p-8 text-white shadow-xl shadow-[#FF6A00]/30">
        <div className="flex items-center gap-3">
          <Wallet className="h-5 w-5" />
          <span className="text-sm font-bold uppercase tracking-wider opacity-90">Current Balance</span>
        </div>
        <div className="mt-3 text-4xl sm:text-5xl font-black">
          ₦{(wallet?.balance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
        </div>
      </div>

      <div className="rounded-3xl bg-card border border-border p-6 space-y-5">
        {statusLoading ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Checking funding availability…
          </p>
        ) : !onlineFundingEnabled ? (
          <div role="status" className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <Info className="mt-0.5 h-5 w-5 shrink-0" />
            <div className="space-y-1.5">
              <p className="font-bold">Online card funding is temporarily unavailable</p>
              <p className="leading-6">
                Paystack funding is switched off while payment credentials are being restored. Your existing balance and
                transaction history are unchanged. To fund your wallet, contact support from the Tickets page.
              </p>
            </div>
          </div>
        ) : (
          <>
            <div>
              <label className="text-sm font-bold mb-1.5 block" htmlFor="funding-method">Method</label>
              <select id="funding-method" value="paystack" disabled className="w-full px-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-[#FF6A00]">
                <option value="paystack">Paystack</option>
              </select>
            </div>

            <div>
              <label className="text-sm font-bold mb-1.5 block">Quick Amount</label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {QUICK_AMOUNTS.map((a) => {
                  const active = Number(amount) === a;
                  return (
                    <button
                      key={a}
                      type="button"
                      onClick={() => setAmount(String(a))}
                      className={`px-3 py-2.5 rounded-xl text-sm font-semibold border transition ${
                        active ? "bg-[#FF6A00] text-white border-[#FF6A00]" : "bg-background border-border hover:border-[#FF6A00]"
                      }`}
                    >
                      ₦{a.toLocaleString()}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-sm font-bold mb-1.5 block" htmlFor="funding-amount">Amount (₦)</label>
              <input
                id="funding-amount"
                type="number" min={100} step={100} value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Enter amount in Naira"
                className="w-full px-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-[#FF6A00]"
              />
            </div>

            <button
              onClick={pay}
              disabled={loading}
              className="w-full px-6 py-3.5 rounded-2xl bg-[#FF6A00] text-white font-bold shadow-lg shadow-[#FF6A00]/30 disabled:opacity-60 transition hover:shadow-xl inline-flex items-center justify-center gap-2"
            >
              {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Redirecting…</> : "Pay with Paystack"}
            </button>
          </>
        )}
      </div>

      <div className="rounded-3xl bg-card border border-border overflow-hidden">
        <div className="p-5 border-b border-border"><h2 className="font-bold">Transactions</h2></div>
        {txns.length ? (
          <div className="divide-y divide-border">
            {txns.map((t) => (
              <div key={t.id} className="p-4 grid grid-cols-[auto_minmax(0,1fr)_auto] gap-3 items-center">
                <div className={`grid h-9 w-9 place-items-center rounded-xl ${t.type === "credit" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>
                  {t.type === "credit" ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{t.description}</div>
                  <div className="text-[11px] text-muted-foreground">{new Date(t.created_at).toLocaleString()}</div>
                </div>
                <div className={`font-black ${t.type === "credit" ? "text-emerald-600" : "text-red-600"}`}>
                  {t.type === "credit" ? "+" : "−"}₦{Number(t.amount).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center text-sm text-muted-foreground">No transactions yet.</div>
        )}
      </div>
    </div>
  );
}
