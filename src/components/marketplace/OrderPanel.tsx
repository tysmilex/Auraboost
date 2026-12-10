import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Clipboard, Info, Loader2, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { BrandIcon } from "@/components/BrandIcon";
import { useCurrency } from "@/components/CurrencyProvider";
import { placeProductOrder } from "@/lib/catalog/catalog.functions";
import type { MarketplaceService } from "@/lib/marketplace/marketplace.functions";

const QUICK_QTY = [100, 500, 1000, 5000, 10000];

/**
 * Service detail + order form. The price shown is the Naira price per 1,000
 * converted for display; the database charges the wallet, so a manipulated
 * browser value can never change what is owed.
 */
export function OrderPanel({ service, balance }: { service: MarketplaceService; balance: number }) {
  const qc = useQueryClient();
  const { currency, format, formatNative } = useCurrency();
  const placeFn = useServerFn(placeProductOrder);

  const [link, setLink] = useState("");
  const [qty, setQty] = useState(service.min_order);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLink("");
    setQty(service.min_order);
  }, [service.id, service.min_order]);

  const perUnit = service.price_per_1k_ngn / 1000;
  const charge = +(perUnit * qty).toFixed(2);
  const qtyOk = Number.isFinite(qty) && qty >= service.min_order && qty <= service.max_order;
  const linkOk = link.trim().length >= 5;
  const fundsOk = balance >= charge;
  const canSubmit = qtyOk && linkOk && fundsOk && !loading;

  const problem = !linkOk
    ? "Paste the link or username to continue."
    : !qtyOk
      ? `Quantity must be between ${service.min_order.toLocaleString()} and ${service.max_order.toLocaleString()}.`
      : !fundsOk
        ? `Not enough wallet balance. You need ${format(charge)} and your wallet holds ${formatNative(balance)}.`
        : "";

  const refillText = service.refill
    ? service.refill_days
      ? `Yes, ${service.refill_days} days`
      : "Yes"
    : service.refill_status?.trim() || "No refill";

  async function paste() {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setLink(text.trim());
      else toast.error("The clipboard is empty.");
    } catch {
      toast.error("Your browser blocked clipboard access. Paste the link by hand.");
    }
  }

  async function submit() {
    if (!canSubmit) return;
    setLoading(true);
    try {
      const result = await placeFn({ data: { productId: service.id, link: link.trim(), quantity: qty } });
      if (!result?.ok) {
        toast.error(result?.error ?? "The order could not be placed.");
        return;
      }
      toast.success("Order placed. Your wallet was charged and the order is being processed.");
      qc.invalidateQueries({ queryKey: ["wallet"] });
      qc.invalidateQueries({ queryKey: ["orders"] });
      qc.invalidateQueries({ queryKey: ["marketplace"] });
      setLink("");
      setQty(service.min_order);
    } catch (error: any) {
      toast.error(error?.message ?? "The order could not be placed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <aside className="min-w-0 space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5 lg:sticky lg:top-24">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-border bg-secondary">
          <BrandIcon name={service.platform} className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary-dark">
            {service.platform} · {service.subcategory}
          </p>
          <h2 className="mt-0.5 text-base font-semibold leading-snug">{service.display_name}</h2>
        </div>
      </div>

      <p className="rounded-xl bg-secondary/60 p-3 text-[13px] leading-relaxed text-slate">
        {service.description?.trim() ||
          `${service.display_name} is delivered to the exact ${service.platform} link you submit. The quantity you choose is added once the order starts. Make sure the account is public and the link is correct, because an order cannot be changed after it is sent.`}
      </p>

      <dl className="grid grid-cols-2 gap-2 text-[12px]">
        <Spec label="Price / 1,000" value={format(service.price_per_1k_ngn)} strong />
        <Spec label="Delivery" value={service.delivery_time || service.avg_time || "Not provided"} />
        <Spec label="Minimum" value={service.min_order.toLocaleString()} />
        <Spec label="Maximum" value={service.max_order.toLocaleString()} />
        <Spec label="Refill" value={refillText} />
        <Spec label="Cancel" value={service.cancellable ? "Available" : "Not available"} />
      </dl>

      {service.retention && (
        <p className="flex items-start gap-2 rounded-xl border border-primary/20 bg-primary-light p-3 text-[12px] text-primary-dark">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{service.retention}</span>
        </p>
      )}

      <div className="space-y-1.5">
        <label htmlFor="order-link" className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {service.platform} link or username
        </label>
        <div className="flex gap-2">
          <input
            id="order-link"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            placeholder={`Paste your ${service.platform} link`}
            inputMode="url"
            className="h-11 min-w-0 flex-1 rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
          <button type="button" onClick={paste} className="btn-secondary h-11 shrink-0 px-3 text-sm" aria-label="Paste link">
            <Clipboard className="h-4 w-4" />
            <span className="hidden sm:inline">Paste</span>
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="order-qty" className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Quantity
        </label>
        <input
          id="order-qty"
          type="number"
          inputMode="numeric"
          value={qty}
          min={service.min_order}
          max={service.max_order}
          onChange={(event) => setQty(Math.max(0, Math.trunc(Number(event.target.value) || 0)))}
          className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm tabular-nums outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
        <div className="flex flex-wrap gap-1.5">
          {QUICK_QTY.filter((n) => n >= service.min_order && n <= service.max_order).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setQty(n)}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold tabular-nums transition-colors ${
                qty === n ? "border-primary bg-primary text-white" : "border-border bg-background hover:border-primary/40"
              }`}
            >
              {n.toLocaleString()}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-muted-foreground">
          Allowed range: {service.min_order.toLocaleString()} to {service.max_order.toLocaleString()}.
        </p>
      </div>

      <div className="rounded-xl border border-primary/25 bg-primary-light p-3.5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary-dark">Total to pay</p>
            <p className="mt-0.5 text-2xl font-black tabular-nums text-primary-dark">{format(charge)}</p>
          </div>
          <Sparkles className="h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
        </div>
        <div className="mt-2 space-y-0.5 text-[11px] text-primary-dark/90">
          <p>
            {service.price_per_1k_ngn.toLocaleString("en-NG", { minimumFractionDigits: 2 })} NGN per 1,000 ×{" "}
            {qty.toLocaleString()} = {charge.toLocaleString("en-NG", { minimumFractionDigits: 2 })} NGN
          </p>
          {currency !== "NGN" && <p>Your wallet is charged in Naira: {formatNative(charge)}</p>}
          <p>Wallet balance: {formatNative(balance)}</p>
        </div>
      </div>

      {problem && (
        <p className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-[12px] text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {problem}
        </p>
      )}

      <button
        type="button"
        onClick={submit}
        disabled={!canSubmit}
        className="btn-primary h-12 w-full rounded-xl text-sm disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? (
          <span className="inline-flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" /> Placing order…
          </span>
        ) : (
          <span className="inline-flex items-center gap-2">
            <Zap className="h-4 w-4" /> Place order
          </span>
        )}
      </button>
      <p className="text-center text-[11px] text-muted-foreground">
        The final price is checked on our server before your wallet is charged.
      </p>
    </aside>
  );
}

function Spec({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="rounded-lg border border-border bg-background px-2.5 py-2">
      <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className={`mt-0.5 truncate text-[12px] ${strong ? "font-bold tabular-nums text-primary-dark" : "font-medium text-foreground"}`} title={value}>
        {value}
      </dd>
    </div>
  );
}
