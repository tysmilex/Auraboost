import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  CheckCircle2,
  ChevronDown,
  Clipboard,
  HelpCircle,
  Info,
  Loader2,
  RefreshCw,
  ThumbsUp,
  X,
} from "lucide-react";
import { useCurrency } from "@/components/CurrencyProvider";
import { placeMarketplaceOrder } from "@/lib/marketplace/place-order.functions";
import { formatDripfeedInterval, validateDripfeed } from "@/lib/marketplace/dripfeed";
import type { MarketplaceService } from "@/lib/marketplace/marketplace.functions";
import { useOrderPopup } from "@/components/orders/OrderStatusPopup";
import { orderChargeNgn, validateOrderLink, validateQuantity } from "@/lib/marketplace/order-input";
import { CategorySheet, ServiceSheet, type PickerCategory } from "./OrderPickers";

const QUICK_QTY = [100, 500, 1000, 5000, 10000];

const INPUT_CLASS =
  "min-h-[50px] w-full rounded-xl border border-[#dfe3ea] bg-[#FFFFFF] px-3.5 text-base text-[#111111] outline-none placeholder:text-[#6b7280] transition-colors focus:border-[#ff6a00] focus:ring-[3px] focus:ring-[#ff6a00]/10 sm:text-[14px]";

type PlacedOrder = {
  id: string;
  service: string;
  platform: string;
  quantity: number;
  amount: number;
  dripfeed: boolean;
};

function FieldLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-2 block text-[13px] font-bold text-[#333333]">
      {children}
    </label>
  );
}

/**
 * The order form below the platform selector.
 *
 * The layout follows the reference website: category and service bottom-sheet
 * pickers, a service fact card, a Description accordion, Link and Quantity
 * fields, Drip-feed, and a navy Charge/Submit bar. Pricing, validation,
 * favourite saving and order placement keep using the existing backend.
 */
export function OrderPanel({
  service,
  services,
  categories,
  category,
  onCategoryChange,
  onServiceChange,
  favouriteIds,
  onToggleFavourite,
  balance,
  balanceReady = true,
  balanceError = false,
  rechecking = false,
  onRecheck,
}: {
  service: MarketplaceService | null;
  /** Services visible for the current platform, category and favourites filter. */
  services: MarketplaceService[];
  /** Category rows for the current platform, including "All categories". */
  categories: PickerCategory[];
  category: string;
  onCategoryChange: (key: string) => void;
  onServiceChange: (id: string) => void;
  favouriteIds: Set<string>;
  onToggleFavourite: (id: string) => void;
  balance: number;
  /** False while the real wallet balance is still loading or failed to load. */
  balanceReady?: boolean;
  balanceError?: boolean;
  rechecking?: boolean;
  onRecheck?: () => void;
}) {
  const qc = useQueryClient();
  const { format } = useCurrency();
  const { showOrderUpdate } = useOrderPopup();
  const placeFn = useServerFn(placeMarketplaceOrder);
  const submitting = useRef(false);

  const [categoryOpen, setCategoryOpen] = useState(false);
  const [serviceOpen, setServiceOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [link, setLink] = useState("");
  // Keep the quantity as text so the field can be cleared and typed into normally.
  const [qtyInput, setQtyInput] = useState(service ? String(service.min_order) : "");
  const [dripOn, setDripOn] = useState(false);
  const [runs, setRuns] = useState(2);
  const [interval, setIntervalMinutes] = useState(60);
  const [loading, setLoading] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [lastPlaced, setLastPlaced] = useState<PlacedOrder | null>(null);

  useEffect(() => {
    setLink("");
    setQtyInput(service ? String(service.min_order) : "");
    setDripOn(false);
    setRuns(2);
    setIntervalMinutes(60);
    setNotesOpen(false);
    setAttempted(false);
  }, [service?.id, service?.min_order]);

  const active = service;
  const favourite = active ? favouriteIds.has(active.id) : false;
  const categoryLabel = categories.find((item) => item.key === category)?.label ?? "";
  const serviceLabel = active ? `${active.supplier_id} - ${active.display_name}` : "";

  const qty = active ? (qtyInput.trim() === "" ? 0 : Math.trunc(Number(qtyInput))) : 0;
  const charge = active ? orderChargeNgn(active.price_per_1k_ngn, qty) : 0;
  const linkCheck = active ? validateOrderLink(link, active.platform) : null;
  const qtyCheck = active ? validateQuantity(qty, active.min_order, active.max_order) : null;
  const dripSupported = Boolean(active?.dripfeed);
  const dripCheck =
    active && dripOn ? validateDripfeed({ supported: dripSupported, quantity: qty, runs, interval }) : null;
  const dripOk = !dripOn || Boolean(dripCheck?.ok);
  const minimumCharge = 1;
  const chargeOk = charge >= minimumCharge;
  const fundsOk = balanceReady && balance >= charge;
  const canSubmit = Boolean(
    active && linkCheck?.ok && qtyCheck?.ok && dripOk && chargeOk && fundsOk && !loading,
  );

  const minQtyForCharge = active
    ? Math.min(active.max_order, Math.max(active.min_order, Math.ceil(1000 / active.price_per_1k_ngn)))
    : 0;
  const showProblem =
    Boolean(active) &&
    (attempted ||
      (link.length > 0 && Boolean(linkCheck && !linkCheck.ok)) ||
      (qtyInput.trim() !== "" && Boolean(qtyCheck && !qtyCheck.ok)) ||
      (dripOn && !dripOk) ||
      (qty > 0 && !chargeOk) ||
      (balanceReady ? !fundsOk : attempted));

  function changeQuantity(value: string) {
    // Digits only, with no leading zero. An empty field stays empty while typing.
    const digits = value.replace(/[^\d]/g, "").replace(/^0+(?=\d)/, "");
    setQtyInput(digits);
  }

  const problem = !active
    ? ""
    : !link.trim()
      ? "Paste the link or username to continue."
      : linkCheck && !linkCheck.ok
        ? linkCheck.error
        : qtyCheck && !qtyCheck.ok
          ? qtyCheck.error
          : dripOn && dripCheck && !dripCheck.ok
            ? dripCheck.error
            : !chargeOk
              ? `This quantity is below the ${format(minimumCharge)} minimum charge. Use at least ${minQtyForCharge.toLocaleString()} units.`
              : !balanceReady
                ? balanceError
                  ? "We could not load your wallet balance. Open the Wallet page and try again."
                  : "Checking your wallet balance…"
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
    const svc = active;
    if (!svc || !canSubmit || submitting.current) return;
    submitting.current = true;
    setLoading(true);
    try {
      const result = await placeFn({
        data: {
          productId: svc.id,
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
      const orderId = String(placed?.id ?? "");
      setLastPlaced({
        id: orderId,
        service: svc.display_name,
        platform: svc.platform,
        quantity: Number(placed?.quantity ?? qty),
        amount: Number(placed?.price ?? charge),
        dripfeed: Boolean(placed?.dripfeed),
      });
      showOrderUpdate({
        orderRef: orderId,
        service: svc.display_name,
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
      setQtyInput(String(svc.min_order));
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

  const hasGuarantee = Boolean(active && active.guarantee_text.toLowerCase() !== "no" && active.guarantee_text);
  const chip = !active
    ? { text: "", muted: true }
    : hasGuarantee
      ? { text: active.guarantee_text, muted: false }
      : active.facts.quality
        ? { text: active.facts.quality, muted: false }
        : { text: "No refill", muted: true };

  const summary = active
    ? [
        active.facts.quality ? `Quality: ${active.facts.quality}.` : "",
        hasGuarantee ? `Guarantee: ${active.guarantee_text}.` : "No refill guarantee.",
        `Delivered to the ${active.platform} link or username you submit.`,
      ]
        .filter(Boolean)
        .join(" ")
    : "";

  const tiles = active
    ? [
        {
          label: "Delivery",
          value: active.facts.speed ?? active.facts.avgDelivery ?? "Not stated",
          sub:
            active.facts.speed && active.facts.avgDelivery
              ? `average ${active.facts.avgDelivery}`
              : "supplier estimate",
        },
        {
          label: "Start",
          value: active.facts.startTime ?? "Not stated",
          sub: "estimated start time",
        },
        {
          label: "Guarantee",
          value: hasGuarantee ? active.guarantee_text : "No refill",
          sub: hasGuarantee ? "refill period" : "no refill policy",
        },
      ]
    : [];

  const factRows = active
    ? (
        [
          active.facts.startTime ? { label: "Start time", value: active.facts.startTime } : null,
          active.facts.speed ? { label: "Delivery speed", value: active.facts.speed } : null,
          active.facts.quality ? { label: "Quality", value: active.facts.quality } : null,
          {
            label: "Refill / guarantee",
            value: hasGuarantee ? active.guarantee_text : "No refill",
          },
          active.facts.drop ? { label: "Drop rate", value: active.facts.drop } : null,
          active.facts.avgDelivery ? { label: "Estimated delivery", value: active.facts.avgDelivery } : null,
        ].filter((row): row is { label: string; value: string } => Boolean(row))
      )
    : [];

  return (
    <>
      <CategorySheet
        open={categoryOpen}
        items={categories}
        value={category}
        onPick={(key) => {
          onCategoryChange(key);
          setCategoryOpen(false);
        }}
        onClose={() => setCategoryOpen(false)}
      />
      <ServiceSheet
        open={serviceOpen}
        services={services}
        selectedId={active?.id ?? ""}
        favouriteIds={favouriteIds}
        onPick={(id) => {
          onServiceChange(id);
          setServiceOpen(false);
        }}
        onToggleFavourite={onToggleFavourite}
        onClose={() => setServiceOpen(false)}
      />

      <form
        noValidate
        aria-label="New order"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className="mb-4">
          <FieldLabel htmlFor="order-category-trigger">Category</FieldLabel>
          <button
            id="order-category-trigger"
            type="button"
            aria-haspopup="dialog"
            onClick={() => setCategoryOpen(true)}
            className="flex min-h-12 w-full items-center justify-between gap-2.5 rounded-[10px] border border-[#dfe3ea] bg-[#FFFFFF] px-3.5 py-2.5 text-left font-[inherit] text-base text-[#111111] transition-colors hover:border-[#ff6a00] focus:outline-none focus-visible:border-[#ff6a00] focus-visible:ring-[3px] focus-visible:ring-[#ff6a00]/15 sm:text-[14px]"
          >
            <span className={`min-w-0 break-words ${categoryLabel ? "" : "text-[#6b7280]"}`}>
              {categoryLabel || "Tap to choose a category"}
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-[#6b7280]" aria-hidden="true" />
          </button>
        </div>

        <div className="mb-4">
          <FieldLabel htmlFor="order-service-trigger">Service</FieldLabel>
          <button
            id="order-service-trigger"
            type="button"
            aria-haspopup="dialog"
            onClick={() => setServiceOpen(true)}
            className="flex min-h-12 w-full items-center justify-between gap-2.5 rounded-[10px] border border-[#dfe3ea] bg-[#FFFFFF] px-3.5 py-2.5 text-left font-[inherit] text-base text-[#111111] transition-colors hover:border-[#ff6a00] focus:outline-none focus-visible:border-[#ff6a00] focus-visible:ring-[3px] focus-visible:ring-[#ff6a00]/15 sm:text-[14px]"
          >
            <span className={`min-w-0 break-words ${serviceLabel ? "" : "text-[#6b7280]"}`}>
              {serviceLabel || "Tap to choose a service"}
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-[#6b7280]" aria-hidden="true" />
          </button>
        </div>

        {lastPlaced && (
          <section
            aria-live="polite"
            className="mb-4 rounded-[14px] border border-emerald-300 bg-emerald-50 p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="flex items-center gap-2 text-[13.5px] font-bold text-emerald-900">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Order placed
              </h3>
              <button
                type="button"
                onClick={() => setLastPlaced(null)}
                aria-label="Dismiss order confirmation"
                className="-mr-2 -mt-2 grid h-11 w-11 place-items-center rounded-full text-emerald-800 hover:bg-emerald-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
              <div className="col-span-2">
                <dt className="text-emerald-800/80">Order ID</dt>
                <dd className="break-all font-mono text-[11px] font-bold text-emerald-950">
                  {lastPlaced.id || "—"}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-emerald-800/80">Service</dt>
                <dd className="break-words font-semibold text-emerald-950">{lastPlaced.service}</dd>
              </div>
              <div>
                <dt className="text-emerald-800/80">Quantity</dt>
                <dd className="font-semibold tabular-nums text-emerald-950">
                  {lastPlaced.quantity.toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-emerald-800/80">Amount</dt>
                <dd className="font-semibold tabular-nums text-emerald-950">{format(lastPlaced.amount)}</dd>
              </div>
              {lastPlaced.dripfeed && (
                <p className="col-span-2 text-[11px] text-emerald-800">
                  Drip-feed order. Batches are scheduled automatically.
                </p>
              )}
            </dl>
            <Link
              to="/orders"
              search={{ order: lastPlaced.id }}
              className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-[13px] font-bold text-emerald-900 underline underline-offset-2"
            >
              View this order in Orders
            </Link>
          </section>
        )}

        {!active ? (
          <div className="rounded-[14px] border border-[#e6e9ef] bg-[#FFFFFF] p-4 text-[13px] leading-relaxed text-[#6b7280]">
            No service matches this view. Choose another platform or category, or turn off the Favourites or With guarantee filter.
          </div>
        ) : (
          <>
            {/* Service facts and price */}
            <div className="rounded-[14px] border border-[#e6e9ef] bg-[#FFFFFF] p-3.5">
              <div className="mb-2.5 flex items-center justify-between gap-2.5">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-bold"
                  style={
                    chip.muted
                      ? { background: "#f2f4f7", color: "#6b7280", borderColor: "#e6e9ef" }
                      : { background: "#fff2eb", color: "#a84200", borderColor: "#ffe3d2" }
                  }
                >
                  {chip.text}
                </span>
                {onRecheck && (
                  <button
                    type="button"
                    onClick={onRecheck}
                    disabled={rechecking}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[9px] border border-[#dfe3ea] bg-[#FFFFFF] px-2.5 text-[12px] font-bold text-[#a84200] transition-colors hover:border-[#ff6a00] disabled:cursor-default disabled:opacity-55"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${rechecking ? "animate-spin" : ""}`}
                      aria-hidden="true"
                    />
                    Re-check
                  </button>
                )}
              </div>

              <p className="mb-3 text-[13.5px] leading-[1.55] text-[#333333]">{summary}</p>

              <div className="grid grid-cols-3 gap-1.5">
                {tiles.map((tile) => (
                  <div
                    key={tile.label}
                    className="min-w-0 rounded-[10px] border border-[#e6e9ef] bg-[#f2f4f7] px-2 py-2"
                  >
                    <div className="text-[8.5px] font-extrabold uppercase tracking-[0.05em] text-[#6b7280]">
                      {tile.label}
                    </div>
                    <div className="mt-1 break-words text-[12px] font-bold leading-[1.3] text-[#111111]">
                      {tile.value}
                    </div>
                    <div className="mt-0.5 break-words text-[9.5px] leading-[1.35] text-[#6b7280]">
                      {tile.sub}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex items-center justify-between gap-2.5 border-t border-[#e6e9ef] pt-3">
                <div className="min-w-0">
                  <div className="text-[16px] font-extrabold leading-tight text-[#111111]">
                    {format(active.price_per_1k_ngn)}
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-[#6b7280]">per 1000</div>
                </div>
                <button
                  type="button"
                  aria-pressed={favourite}
                  aria-label={favourite ? "Remove from favourites" : "Save to favourites"}
                  title={favourite ? "Remove from favourites" : "Save to favourites"}
                  onClick={() => onToggleFavourite(active.id)}
                  className={`inline-flex min-h-[34px] min-w-[46px] items-center justify-center gap-1.5 rounded-[9px] border px-2.5 text-[12px] font-extrabold transition-colors ${
                    favourite
                      ? "border-[1.5px] border-[#ff6a00] bg-[#fff2eb] text-[#a84200]"
                      : "border-[#dfe3ea] bg-[#FFFFFF] text-[#333333] hover:border-[#ff6a00] hover:text-[#ff6a00]"
                  }`}
                >
                  <ThumbsUp
                    className={`h-3.5 w-3.5 ${favourite ? "fill-current" : ""}`}
                    aria-hidden="true"
                  />
                </button>
              </div>

              <div className="mt-2.5 border-t border-[#e6e9ef] pt-2.5 text-[11px] text-[#6b7280]">
                Service ID {active.supplier_id} · Min {active.min_order.toLocaleString()} · Max{" "}
                {active.max_order.toLocaleString()}
              </div>
            </div>

            {/* Description accordion */}
            <button
              type="button"
              id="service-notes-btn"
              aria-expanded={notesOpen}
              aria-controls="service-notes"
              onClick={() => setNotesOpen((value) => !value)}
              className="mt-3 flex min-h-[52px] w-full items-center justify-between gap-3 rounded-[14px] border border-[#e6e9ef] bg-[#FFFFFF] px-[14px] py-[13px] text-left"
            >
              <span>
                <span className="block text-[13.5px] font-bold text-[#111111]">Description</span>
                <span className="mt-[3px] block text-[11.5px] text-[#6b7280]">Rules and refill terms</span>
              </span>
              <ChevronDown
                className={`h-[15px] w-[15px] shrink-0 text-[#6b7280] transition-transform ${
                  notesOpen ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </button>

            {notesOpen && (
              <div
                id="service-notes"
                className="mt-2 space-y-3 rounded-[14px] border border-[#e6e9ef] bg-[#FFFFFF] p-3.5"
              >
                <div>
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#6B7280]">
                    Service Description
                  </p>
                  <p className="mt-1 break-words text-[13.5px] font-bold leading-snug text-[#111111]">
                    {active.display_name}
                  </p>
                  <p className="mt-1 break-words text-[12px] text-[#6b7280]">
                    {active.platform} · {active.subcategory} · ID {active.supplier_id}
                  </p>
                </div>

                {factRows.length > 0 && (
                  <dl className="grid grid-cols-2 gap-2">
                    {factRows.map((row) => (
                      <div
                        key={row.label}
                        className="min-w-0 rounded-[10px] border border-[#e6e9ef] bg-[#f2f4f7] px-2.5 py-2"
                      >
                        <dt className="text-[9.5px] font-extrabold uppercase tracking-[0.05em] text-[#6b7280]">
                          {row.label}
                        </dt>
                        <dd className="mt-1 break-words text-[12px] font-semibold leading-snug text-[#111111]">
                          {row.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}

                <div className="rounded-[10px] border border-[#ffe3d2] bg-[#fff2eb] px-3 py-2.5">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.05em] text-[#a84200]">
                    Min – Max
                  </p>
                  <p className="mt-1 text-[12px] font-semibold text-[#111111]">
                    {active.min_order.toLocaleString()} – {active.max_order.toLocaleString()} units ·{" "}
                    {format(active.price_per_1k_ngn)} per 1,000
                  </p>
                </div>

                <ul className="space-y-1.5">
                  {active.facts.conditions.map((item) => (
                    <li
                      key={item}
                      className="flex gap-2 break-words text-[11.5px] leading-relaxed text-[#333333]"
                    >
                      <span
                        className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#ff6a00]"
                        aria-hidden="true"
                      />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Link */}
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between gap-2.5">
                <label htmlFor="order-link" className="text-[13px] font-bold text-[#111111]">
                  Link
                </label>
                <button
                  type="button"
                  onClick={paste}
                  className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border border-[#e6e9ef] bg-[#f2f4f7] px-3 text-[11.5px] font-bold text-[#6b7280] transition-colors hover:border-[#ff6a00] hover:bg-[#fff2eb] hover:text-[#ff6a00]"
                >
                  <Clipboard className="h-3.5 w-3.5" aria-hidden="true" />
                  Paste
                </button>
              </div>
              <input
                id="order-link"
                value={link}
                onChange={(event) => setLink(event.target.value)}
                placeholder={active.facts.linkHint}
                inputMode="url"
                autoComplete="off"
                className={INPUT_CLASS}
              />
              <p className="mt-1.5 text-[11px] text-[#6b7280]">
                {active.facts.linkHint}. Check it before you pay.
              </p>
            </div>

            {/* Quantity */}
            <div className="mt-4">
              <FieldLabel htmlFor="order-qty">Quantity</FieldLabel>
              <input
                id="order-qty"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                value={qtyInput}
                placeholder={String(active.min_order)}
                onChange={(event) => changeQuantity(event.target.value)}
                aria-describedby="order-qty-help"
                className={`${INPUT_CLASS} tabular-nums`}
              />
              <p id="order-qty-help" className="mt-1.5 inline-block rounded-md border border-[#e6e9ef] bg-[#f2f4f7] px-2.5 py-[3px] text-[11px] font-medium text-[#6B7280]">
                Min: {active.min_order.toLocaleString()} - Max: {active.max_order.toLocaleString()}
              </p>
              <div className="mb-3 mt-2 flex flex-wrap gap-2">
                {QUICK_QTY.filter((n) => n >= active.min_order && n <= active.max_order).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setQtyInput(String(n))}
                    aria-pressed={qty === n}
                    className={`min-h-8 rounded-[14px] border px-3 py-1 text-[11px] font-semibold tabular-nums transition-colors ${
                      qty === n
                        ? "border-[#ff6a00] bg-[#ffe3d2] text-[#ff6a00]"
                        : "border-[#e6e9ef] bg-[#f2f4f7] text-[#6b7280] hover:border-[#ff6a00] hover:bg-[#ffe3d2] hover:text-[#ff6a00]"
                    }`}
                  >
                    {n.toLocaleString()}
                  </button>
                ))}
              </div>
            </div>

            {/* Drip-feed delivery */}
            <div className="mt-1">
              <label
                className={`inline-flex items-center gap-2.5 text-[13px] font-bold text-[#333333] ${
                  dripSupported ? "cursor-pointer" : "cursor-not-allowed opacity-70"
                }`}
              >
                <input
                  type="checkbox"
                  checked={dripOn}
                  disabled={!dripSupported}
                  onChange={(event) => setDripOn(event.target.checked)}
                  className="h-[18px] w-[18px] cursor-pointer accent-[#ff6a00]"
                />
                <HelpCircle className="h-[18px] w-[18px] text-[#ff6a00]" aria-hidden="true" />
                <span>Drip-feed</span>
              </label>
              <p className="mt-1 text-[11px] leading-relaxed text-[#6b7280]">
                {dripSupported
                  ? "Split this order into scheduled batches. The total quantity and price stay the same."
                  : "Drip-feed delivery is not available for this service. Place a standard order instead."}
              </p>

              {dripOn && dripSupported && (
                <div className="mt-3 space-y-2.5 rounded-[14px] border border-[#e6e9ef] bg-[#FFFFFF] p-3.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor="drip-runs"
                        className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-wider text-[#6b7280]"
                      >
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
                        className="min-h-[46px] w-full rounded-xl border border-[#dfe3ea] bg-[#FFFFFF] px-3 text-base tabular-nums text-[#111111] outline-none focus:border-[#ff6a00] focus:ring-[3px] focus:ring-[#ff6a00]/10 sm:text-[14px]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="drip-interval"
                        className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-wider text-[#6b7280]"
                      >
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
                        className="min-h-[46px] w-full rounded-xl border border-[#dfe3ea] bg-[#FFFFFF] px-3 text-base tabular-nums text-[#111111] outline-none focus:border-[#ff6a00] focus:ring-[3px] focus:ring-[#ff6a00]/10 sm:text-[14px]"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[2, 3, 5, 10].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setRuns(preset)}
                        aria-pressed={runs === preset}
                        className={`min-h-8 rounded-full border px-3 text-[11px] font-semibold ${
                          runs === preset
                            ? "border-[#ff6a00] bg-[#ffe3d2] text-[#ff6a00]"
                            : "border-[#e6e9ef] bg-[#f2f4f7] text-[#6b7280] hover:border-[#ff6a00]"
                        }`}
                      >
                        {preset} batches
                      </button>
                    ))}
                  </div>
                  {dripBatch != null ? (
                    <p className="rounded-[10px] border border-[#ffe3d2] bg-[#fff2eb] px-2.5 py-2 text-[11px] font-medium text-[#a84200]">
                      {runs} batches of {dripBatch.toLocaleString()} units, one batch every{" "}
                      {formatDripfeedInterval(interval)}.
                    </p>
                  ) : dripCheck && !dripCheck.ok ? (
                    <p className="rounded-[10px] border border-amber-300 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900">
                      {dripCheck.error}
                    </p>
                  ) : null}
                  <p className="text-[10px] leading-relaxed text-[#6b7280]">
                    Batches are sent to the supplier as one drip-feed order. A batch starts every interval until
                    all batches are scheduled.
                  </p>
                </div>
              )}
            </div>

            {showProblem && problem && (
              <p
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-[12px] text-red-700"
              >
                <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {problem}
              </p>
            )}

            <p className="mt-3 flex items-start gap-1.5 text-[10.5px] leading-relaxed text-[#6b7280]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                If the order is rejected, the full amount returns to your wallet. Charges settle in NGN; the price
                shown is converted for display only.
              </span>
            </p>

            {/* Charge and Submit bar */}
            <div className="mt-4 flex items-center justify-between gap-3 rounded-[14px] bg-[#111111] px-4 py-3.5">
              <div className="min-w-0 flex-1">
                <div className="mb-[3px] text-[10.5px] font-extrabold uppercase tracking-[0.07em] text-white/60">
                  Charge
                </div>
                <output
                  htmlFor="order-qty"
                  aria-live="polite"
                  className="block break-words text-[21px] font-extrabold leading-[1.15] text-white"
                >
                  {qty > 0 ? format(charge) : "\u00A0"}
                </output>
              </div>
              <button
                type="submit"
                disabled={!canSubmit}
                className="flex min-h-[46px] flex-none items-center justify-center gap-2 rounded-[11px] bg-[#ff6a00] px-[18px] text-[14px] font-bold text-white transition-colors hover:bg-[#e85f00] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Placing…
                  </>
                ) : (
                  "Submit"
                )}
              </button>
            </div>
          </>
        )}
      </form>
    </>
  );
}
