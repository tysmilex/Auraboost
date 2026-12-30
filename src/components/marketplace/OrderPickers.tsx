import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, Search, ThumbsUp, X } from "lucide-react";
import { BrandIcon } from "@/components/BrandIcon";
import { useCurrency } from "@/components/CurrencyProvider";
import type { MarketplaceService } from "@/lib/marketplace/marketplace.functions";
import { ALL_PLATFORMS } from "@/lib/marketplace/taxonomy";

export type PickerCategory = { key: string; label: string; count: number };

/** Platform icon buttons, styled after the reference ordering panel. */
export function PlatformIcons({
  items,
  value,
  onChange,
}: {
  items: { key: string; icon: string }[];
  value: string;
  onChange: (key: string) => void;
}) {
  return (
    <div
      className="mb-5 flex flex-wrap items-center justify-center gap-2 rounded-[14px] border border-[#e6e9ef] bg-[#f2f4f7] p-3 sm:gap-2.5 sm:p-3.5 md:justify-start"
      role="group"
      aria-label="Social media platform"
    >
      <button
        type="button"
        aria-pressed={value === ALL_PLATFORMS}
        title="All Services"
        onClick={() => onChange(ALL_PLATFORMS)}
        className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border-2 bg-[#FFFFFF] text-[13px] font-bold text-[#111111] shadow-[0_1px_3px_rgba(0,0,0,0.06)] transition-all hover:-translate-y-0.5 hover:border-[#ff6a00] ${
          value === ALL_PLATFORMS
            ? "border-[#ff6a00] bg-[#ffe3d2] shadow-[0_2px_8px_rgba(255,106,0,0.2)]"
            : "border-transparent"
        }`}
      >
        ALL
      </button>
      {items.map((item) => {
        const active = value === item.key;
        return (
          <button
            key={item.key}
            type="button"
            aria-pressed={active}
            aria-label={item.key}
            title={item.key}
            onClick={() => onChange(item.key)}
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border-2 bg-[#FFFFFF] shadow-[0_1px_3px_rgba(0,0,0,0.06)] transition-all hover:-translate-y-0.5 hover:border-[#ff6a00] ${
              active
                ? "border-[#ff6a00] bg-[#ffe3d2] shadow-[0_2px_8px_rgba(255,106,0,0.2)]"
                : "border-transparent"
            }`}
          >
            <BrandIcon name={item.icon} className="h-[18px] w-[18px]" />
          </button>
        );
      })}
    </div>
  );
}

/** A bottom sheet that slides up from the bottom of the screen. */
function BottomSheet({
  open,
  label,
  onClose,
  children,
}: {
  open: boolean;
  label: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[99999] flex items-end justify-center">
      <div
        className="ab-fade-in absolute inset-0 bg-[#111111]/45"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="ab-sheet-in relative z-10 flex max-h-[86vh] w-full flex-col rounded-t-[18px] bg-[#FFFFFF] shadow-[0_-18px_44px_rgba(17,17,17,0.3)]"
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

function SheetHeader({
  id,
  title,
  placeholder,
  query,
  onQuery,
  onClose,
}: {
  id: string;
  title: string;
  placeholder: string;
  query: string;
  onQuery: (value: string) => void;
  onClose: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  return (
    <div className="border-b border-[#e6e9ef] px-4 py-3.5">
      <div className="mb-2.5 flex items-center justify-between gap-2.5">
        <h3 className="m-0 text-[15px] font-extrabold text-[#111111]">{title}</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[#e6e9ef] bg-[#FFFFFF] text-[17px] leading-none text-[#333333] hover:bg-[#f2f4f7]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <label htmlFor={id} className="sr-only">
        {placeholder}
      </label>
      <input
        ref={inputRef}
        id={id}
        type="text"
        value={query}
        onChange={(event) => onQuery(event.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        className="min-h-[42px] w-full rounded-[10px] border border-[#dfe3ea] bg-[#FFFFFF] px-3 text-base text-[#111111] outline-none placeholder:text-[#6b7280] focus:border-[#ff6a00] focus:ring-[3px] focus:ring-[#ff6a00]/10 sm:text-[14px]"
      />
    </div>
  );
}

/** Category picker: searchable rows with the selected row highlighted. */
export function CategorySheet({
  open,
  items,
  value,
  onPick,
  onClose,
}: {
  open: boolean;
  items: PickerCategory[];
  value: string;
  onPick: (key: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  useEffect(() => {
    if (open) setQuery("");
  }, [open]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => item.label.toLowerCase().includes(q));
  }, [items, query]);

  return (
    <BottomSheet open={open} label="Choose a category" onClose={onClose}>
      <SheetHeader
        id="category-sheet-search"
        title="Choose a category"
        placeholder="Search categories"
        query={query}
        onQuery={setQuery}
        onClose={onClose}
      />
      <div className="flex-1 overflow-y-auto overscroll-contain p-2.5" role="listbox" aria-label="Categories">
        {shown.length === 0 ? (
          <div className="p-5 text-center text-[13px] text-[#6b7280]">Nothing matches that.</div>
        ) : (
          shown.map((item) => {
            const selected = item.key === value;
            return (
              <div
                key={item.key}
                role="option"
                aria-selected={selected}
                className={`mb-[7px] flex items-stretch overflow-hidden rounded-xl border ${
                  selected
                    ? "border-[1.5px] border-[#ff6a00] bg-[#fff2eb]"
                    : "border-[#e6e9ef] bg-[#FFFFFF]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onPick(item.key)}
                  className="min-w-0 flex-1 p-3 text-left"
                >
                  <span className="block break-words text-[13.5px] font-bold leading-[1.4] text-[#111111]">
                    {item.label}
                  </span>
                </button>
                {selected && (
                  <span className="flex flex-none items-center px-3">
                    <Check className="h-4 w-4 text-[#ff6a00]" strokeWidth={3} aria-hidden="true" />
                  </span>
                )}
              </div>
            );
          })
        )}
      </div>
    </BottomSheet>
  );
}

function serviceChip(service: MarketplaceService): { text: string; muted: boolean } {
  const noRefill = service.guarantee_text.toLowerCase() === "no";
  if (!noRefill && service.guarantee_text) return { text: service.guarantee_text, muted: false };
  if (service.facts.quality) return { text: service.facts.quality, muted: false };
  return { text: "No refill", muted: true };
}

/** Service picker: searchable cards with ID, facts, price and favourite control. */
export function ServiceSheet({
  open,
  services,
  selectedId,
  favouriteIds,
  onPick,
  onToggleFavourite,
  onClose,
}: {
  open: boolean;
  services: MarketplaceService[];
  selectedId: string;
  favouriteIds: Set<string>;
  onPick: (id: string) => void;
  onToggleFavourite: (id: string) => void;
  onClose: () => void;
}) {
  const { format } = useCurrency();
  const [query, setQuery] = useState("");
  useEffect(() => {
    if (open) setQuery("");
  }, [open]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return services;
    return services.filter((service) =>
      `${service.supplier_id} ${service.display_name} ${service.subcategory}`.toLowerCase().includes(q),
    );
  }, [services, query]);

  return (
    <BottomSheet open={open} label="Choose a service" onClose={onClose}>
      <SheetHeader
        id="service-sheet-search"
        title="Choose a service"
        placeholder="Search by name or ID"
        query={query}
        onQuery={setQuery}
        onClose={onClose}
      />
      <div className="flex-1 overflow-y-auto overscroll-contain p-2.5" role="listbox" aria-label="Services">
        {shown.length === 0 ? (
          <div className="p-5 text-center text-[13px] text-[#6b7280]">
            {services.length === 0 ? "No service matches this view." : "Nothing matches that."}
          </div>
        ) : (
          shown.map((service) => {
            const selected = service.id === selectedId;
            const favourite = favouriteIds.has(service.id);
            const chip = serviceChip(service);
            const meta = [
              service.facts.speed,
              service.facts.drop,
              `Min ${service.min_order.toLocaleString()} – Max ${service.max_order.toLocaleString()}`,
            ]
              .filter(Boolean)
              .join(" · ");
            return (
              <div
                key={service.id}
                role="option"
                aria-selected={selected}
                className={`mb-[7px] flex items-stretch overflow-hidden rounded-xl border ${
                  selected
                    ? "border-[1.5px] border-[#ff6a00] bg-[#fff2eb]"
                    : "border-[#e6e9ef] bg-[#FFFFFF]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onPick(service.id)}
                  className="min-w-0 flex-1 p-3 text-left"
                >
                  <span className="block break-words text-[13.5px] font-bold leading-[1.4] text-[#111111]">
                    {service.supplier_id} - {service.display_name}
                  </span>
                  <span className="mt-[7px] flex flex-wrap items-center gap-[7px]">
                    <span
                      className="rounded-md px-1.5 py-0.5 text-[10.5px] font-extrabold"
                      style={{
                        background: chip.muted ? "#f2f4f7" : "#fff2eb",
                        color: chip.muted ? "#6b7280" : "#a84200",
                      }}
                    >
                      {chip.text}
                    </span>
                    <span className="break-words text-[11.5px] text-[#6b7280]">{meta}</span>
                  </span>
                  <span className="mt-1.5 block text-[13px] font-extrabold text-[#a84200]">
                    {format(service.price_per_1k_ngn)}{" "}
                    <span className="text-[11.5px] font-medium text-[#6b7280]">per 1000</span>
                  </span>
                </button>
                <div className="flex flex-none flex-col items-center justify-center gap-1.5 px-2.5">
                  <button
                    type="button"
                    aria-pressed={favourite}
                    aria-label={favourite ? "Remove from favourites" : "Save to favourites"}
                    title={favourite ? "Remove from favourites" : "Save to favourites"}
                    onClick={(event) => {
                      event.stopPropagation();
                      onToggleFavourite(service.id);
                    }}
                    className={`grid h-9 w-9 place-items-center rounded-[9px] border transition-colors ${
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
              </div>
            );
          })
        )}
      </div>
    </BottomSheet>
  );
}

