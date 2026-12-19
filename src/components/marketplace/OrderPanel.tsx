import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Clipboard, Info, Loader2, ShieldCheck, Sparkles, Star, Timer, Zap } from "lucide-react";
import { BrandIcon } from "@/components/BrandIcon";
import { useCurrency } from "@/components/CurrencyProvider";
import { placeMarketplaceOrder } from "@/lib/marketplace/place-order.functions";
import { formatDripfeedInterval, validateDripfeed } from "@/lib/marketplace/dripfeed";
import type { MarketplaceService } from "@/lib/marketplace/marketplace.functions";
import { ServiceDetails } from "./ServiceDetails";
import { useOrderPopup } from "@/components/orders/OrderStatusPopup";
import { orderChargeNgn, validateOrderLink, validateQuantity } from "@/lib/marketplace/order-input";

const QUICK_QTY = [100, 500, 1000, 5000, 10000];

/**
 * Service details, then the order form. The price shown is the Naira price converted
 * for display; the database charges the wallet, so a changed browser value can never
 * change what is owed. Drip-feed is enabled only for supplier services that declare it.
 */
export function OrderPanel({
  service,
  balance,
  favourite,
  onToggleFavourite,
}: {
  service: MarketplaceService;
  balance: number;
  favourite: boolean;
  onToggleFavourite: () => void;
}) {
  const qc = useQueryClient();
  const { format } = useCurrency();
  const { showOrderUpdate } = useOrderPopup();
  const placeFn = useServerFn(placeMarketplaceOrder);
  const submitting = useRef(false);

  const [link, setLink] = useState("");
  const [qty, setQty] = useState(service.min_order);
  const [dripOn, setDripOn] = useState(false);
  const [runs, setRuns] = useState(2);
  const [interval, setIntervalMinutes] = useState(60);
  const [loading, setLoading] = useState(false);
  const [attempted, setAttempted] = useState(false);

  useEffect(() => {
    setLink("");
    setQty(service.min_order);
    setDripOn(false);
    setRuns(2);
    setIntervalMinutes(60);
    setAttempted(false);
  }, [service.id, service.min_order]);

  const charge = orderChargeNgn(service.price_per_1k_ngn, qty);
  const linkCheck = validateOrderLink(link, service.platform);
  const qtyCheck = validateQuantity(qty, service.min_order, service.max_order);
  const dripSupported = Boolean(service.dripfeed);
  const dripCheck = dripOn
    ? validateDripfeed({ supported: dripSupported, quantity: qty, runs, interval })
    : null;
  const dripOk = !dripOn || Boolean(dripCheck?.ok);
  const minimumCharge = 1;
  const chargeOk = charge >= minimumCharge;
  const fundsOk = balance >= charge;
  const canSubmit = linkCheck.ok && qtyCheck.ok && dripOk && chargeOk && fundsOk && !loading;

  const minQtyForCharge = Math.min(service.max_order, Math.max(service.min_order, Math.ceil(1000 / service.price_per_1k_ngn)));
  const showProblem =
    attempted ||
    (link.length > 0 && !linkCheck.ok) ||
    (qty > 0 && !qtyCheck.ok) ||
    (dripOn && !dripOk) ||
    (qty > 0 && !chargeOk) ||
    !fundsOk;

  const problem = !link.trim()
    ? "Paste the link or username to continue."
    : !linkCheck.ok
      ? linkCheck.error
      : !qtyCheck.ok
        ? qtyCheck.error
        : dripOn && dripCheck && !dripCheck.ok
          ? dripCheck.error
          : !chargeOk
            ? `This quantity is below the ₦${minimumCharge.toFixed(2)} minimum charge. Use at least ${minQtyForCharge.toLocaleString()} units.`
            : !fundsOk
              ? `Not enough wallet balance. This order costs ${format(charge)}.`
              : "";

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
    setAttempted(true);
    if (!canSubmit || submitting.current) return;
    submitting.current = true;
    setLoading(true);
    try {
      const result = await placeFn({
        data: {
          productId: service.id,
          link: link.trim(),
          quantity: qty,
          dripfeed: dripOn && dripSupported ? { runs, interval } : null,
        },
      });
      if (!result?.ok) {
        toast.error(result?.error ?? "The order could not be placed.");
        return;
      }
      const placed = result.order as any;
      showOrderUpdate({
        orderRef: String(placed?.id ?? ""),
        service: service.display_name,
        quantity: Number(placed?.quantity ?? qty),
        amount: Number(placed?.price ?? charge),
        status: String(placed?.status ?? "pending"),
        date: String(placed?.created_at ?? new Date().toISOString()),
      });
      toast.success(
        placed?.dripfeed
          ? "Drip-feed order placed. Your wallet was charged and the first batch is being scheduled."
          : "Order placed. Your wallet was charged and the order is being processed.",
      );
      qc.invalidateQueries({ queryKey: ["wallet"] });
      qc.invalidateQueries({ queryKey: ["orders"] });
      qc.invalidateQueries({ queryKey: ["marketplace"] });
      qc.invalidateQueries({ queryKey: ["loyalty"] });
      setLink("");
      setQty(service.min_order);
      setDripOn(false);
      setRuns(2);
      setIntervalMinutes(60);
      setAttempted(false);
    } catch (error: any) {
      toast.error(error?.message ?? "The order could not be placed.");
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  const dripBatch = dripOn && dripCheck?.ok ? dripCheck.batchQuantity : null;

  return (
    <aside className="min-w-0 space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-border bg-secondary">
          <BrandIcon name={service.platform} className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary-dark">
            {service.platform} · {service.subcategory}
          </p>
          <h2 className="mt-0.5 text-base font-semibold leading-snug">{service.display_name}</h2>
          <p className="mt-1.5 inline-flex items-center rounded-md border border-border bg-secondary px-2 py-1 font-mono text-[11px] font-bold tracking-wide text-foreground">
            Service ID: {service.supplier_id}
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleFavourite}
          aria-pressed={favourite}
          aria-label={favourite ? "Remove from favourites" : "Save to favourites"}
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border transition-colors ${
            favourite
              ? "border-amber-300 bg-amber-50 text-amber-600 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
              : "border-border text-muted-foreground hover:border-amber-300 hover:text-amber-600"
          }`}
        >
          <Star className={`h-4 w-4 ${favourite ? "fill-current" : ""}`} />
        </button>
      </div>

      <ServiceDetails service={service} />

      <section className="space-y-3 border-t border-border pt-4" aria-label="Place order">
        <h3 className="text-sm font-semibold">Place your order</h3>

        <div className="space-y-1.5">
          <label htmlFor="order-link" className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            {service.platform} link or username
          </label>
          <div className="flex gap-2">
            <input
              id="order-link"
              value={link}
              onChange={(event) => setLink(event.target.value)}
              placeholder={service.facts.linkHint}
              inputMode="url"
              autoComplete="off"
              className="h-11 min-w-0 flex-1 rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
            <button type="button" onClick={paste} className="btn-secondary h-11 shrink-0 px-3 text-sm" aria-label="Paste link">
              <Clipboard className="h-4 w-4" />
            </button>
          </div>
          <p className="text-[10px] text-muted-foreground">{service.facts.linkHint}. Check it before you pay.</p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="order-qty" className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Quantity
            </label>
            <span className="flex items-center gap-1.5 text-[10px] font-semibold tabular-nums">
              <span className="rounded-md border border-border bg-background px-1.5 py-0.5 text-slate">
                Min {service.min_order.toLocaleString()}
              </span>
              <span className="rounded-md border border-border bg-background px-1.5 py-0.5 text-slate">
                Max {service.max_order.toLocaleString()}
              </span>
            </span>
          </div>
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
            Enter a whole number from {service.min_order.toLocaleString()} to {service.max_order.toLocaleString()}.
          </p>
        </div>

        {/* Drip-feed delivery */}
        <div className="space-y-2 rounded-xl border border-border bg-background p-3">
          <label className={`flex items-start gap-2.5 ${dripSupported ? "cursor-pointer" : "cursor-not-allowed opacity-70"}`}>
            <input
              type="checkbox"
              checked={dripOn}
              disabled={!dripSupported}
              onChange={(event) => setDripOn(event.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#FF6A00]"
            />
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 text-[12px] font-semibold">
                <Timer className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> Drip-feed delivery
              </span>
              <span className="mt-0.5 block text-[11px] leading-relaxed text-muted-foreground">
                {dripSupported
                  ? "Split this order into scheduled batches. The total quantity and price stay the same."
                  : "Drip-feed delivery is not available for this service. Place a standard order instead."}
              </span>
            </span>
          </label>

          {dripOn && dripSupported && (
            <div className="space-y-2.5 border-t border-border pt-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label htmlFor="drip-runs" className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Number of batches
                  </label>
                  <input
                    id="drip-runs"
                    type="number"
                    inputMode="numeric"
                    min={2}
                    max={100}
                    step={1}
                    value={runs}
                    onChange={(event) => setRuns(Math.trunc(Number(event.target.value) || 0))}
                    className="h-10 w-full rounded-lg border border-input bg-card px-2.5 text-sm tabular-nums outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="drip-interval" className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Minutes between batches
                  </label>
                  <input
                    id="drip-interval"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={10080}
                    step={1}
                    value={interval}
                    onChange={(event) => setIntervalMinutes(Math.trunc(Number(event.target.value) || 0))}
                    className="h-10 w-full rounded-lg border border-input bg-card px-2.5 text-sm tabular-nums outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[2, 3, 5, 10].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRuns(preset)}
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                      runs === preset ? "border-primary bg-primary text-white" : "border-border bg-card hover:border-primary/40"
                    }`}
                  >
                    {preset} batches
                  </button>
                ))}
              </div>
              {dripBatch != null ? (
                <p className="rounded-lg border border-primary/25 bg-primary-light px-2.5 py-2 text-[11px] font-medium text-primary-dark">
                  {runs} batches of {dripBatch.toLocaleString()} units, one batch every {formatDripfeedInterval(interval)}.
                </p>
              ) : dripCheck && !dripCheck.ok ? (
                <p className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                  {dripCheck.error}
                </p>
              ) : null}
              <p className="text-[10px] leading-relaxed text-muted-foreground">
                Batches are sent to the supplier as one drip-feed order. A batch starts every interval until all batches
                are scheduled.
              </p>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-primary/25 bg-primary-light p-3.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary-dark">Total to pay</p>
              <p className="mt-0.5 text-2xl font-black tabular-nums text-primary-dark">{format(charge)}</p>
            </div>
            <Sparkles className="h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
          </div>
          <p className="mt-1.5 text-[11px] text-primary-dark/90">
            {qty.toLocaleString()} × {format(service.price_per_1k_ngn)} per 1,000
          </p>
        </div>

        {showProblem && problem && (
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
              <Zap className="h-4 w-4" /> {dripOn && dripSupported ? "Place drip-feed order" : "Place order"}
            </span>
          )}
        </button>

        <p className="flex items-start gap-1.5 text-center text-[10px] leading-relaxed text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            If the order is rejected, the full amount returns to your wallet.
          </span>
        </p>
      </section>
    </aside>
  );
}
