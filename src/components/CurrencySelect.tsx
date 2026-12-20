import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { useCurrency } from "./CurrencyProvider";
import { CURRENCY_META, type CurrencyCode } from "@/lib/currency";

/**
 * Premium currency picker.
 *
 * One wallet balance, shown in the currency the customer chooses. A custom
 * listbox with flags, code, symbol, full name, search, keyboard control,
 * click-outside and Escape, with the chosen row ticked.
 */

function FlagNG({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
      <rect width="24" height="16" rx="2" fill="#fff" />
      <rect width="8" height="16" fill="#008751" />
      <rect x="16" width="8" height="16" fill="#008751" />
      <rect x="0.5" y="0.5" width="23" height="15" rx="2" fill="none" stroke="rgba(0,0,0,.12)" />
    </svg>
  );
}
function FlagUS({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
      <rect width="24" height="16" rx="2" fill="#fff" />
      {[0, 2, 4, 6, 8, 10, 12].map((y) => (
        <rect key={y} y={y} width="24" height="1.23" fill="#B22234" />
      ))}
      <rect width="10" height="8.6" fill="#3C3B6E" />
      <g fill="#fff">
        {[1.4, 3.6, 5.8, 8].map((x) =>
          [1.4, 3.2, 5, 6.8].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="0.42" />),
        )}
      </g>
      <rect x="0.5" y="0.5" width="23" height="15" rx="2" fill="none" stroke="rgba(0,0,0,.12)" />
    </svg>
  );
}
function FlagEU({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
      <rect width="24" height="16" rx="2" fill="#003399" />
      {Array.from({ length: 12 }).map((_, index) => {
        const angle = (index / 12) * Math.PI * 2 - Math.PI / 2;
        return (
          <circle
            key={index}
            cx={12 + Math.cos(angle) * 4.9}
            cy={8 + Math.sin(angle) * 4.9}
            r="0.55"
            fill="#FFCC00"
          />
        );
      })}
      <rect x="0.5" y="0.5" width="23" height="15" rx="2" fill="none" stroke="rgba(0,0,0,.12)" />
    </svg>
  );
}
function FlagGB({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
      <rect width="24" height="16" rx="2" fill="#012169" />
      <path d="M0 0 24 16M24 0 0 16" stroke="#fff" strokeWidth="3.2" />
      <path d="M0 0 24 16M24 0 0 16" stroke="#C8102E" strokeWidth="1.4" />
      <path d="M12 0v16M0 8h24" stroke="#fff" strokeWidth="5" />
      <path d="M12 0v16M0 8h24" stroke="#C8102E" strokeWidth="2.8" />
      <rect x="0.5" y="0.5" width="23" height="15" rx="2" fill="none" stroke="rgba(0,0,0,.12)" />
    </svg>
  );
}
function FlagBR({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
      <rect width="24" height="16" rx="2" fill="#009B3A" />
      <path d="M12 2.2 21 8l-9 5.8L3 8Z" fill="#FEDF00" />
      <circle cx="12" cy="8" r="3.1" fill="#002776" />
      <path d="M9.2 7.4c1.6.8 3.7.8 5.6 0" stroke="#fff" strokeWidth="0.7" fill="none" />
      <rect x="0.5" y="0.5" width="23" height="15" rx="2" fill="none" stroke="rgba(0,0,0,.12)" />
    </svg>
  );
}
function FlagCN({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
      <rect width="24" height="16" rx="2" fill="#DE2910" />
      <path d="m5 2.4.7 2.1h2.2L6.1 5.8l.7 2.1L5 6.6 3.2 7.9l.7-2.1-1.8-1.3h2.2Z" fill="#FFDE00" />
      {[
        [9.4, 2.2],
        [10.9, 3.5],
        [10.9, 5.2],
        [9.4, 6.5],
      ].map(([x, y], index) => (
        <circle key={index} cx={x} cy={y} r="0.62" fill="#FFDE00" />
      ))}
      <rect x="0.5" y="0.5" width="23" height="15" rx="2" fill="none" stroke="rgba(0,0,0,.12)" />
    </svg>
  );
}
function FlagEG({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
      <rect width="24" height="16" rx="2" fill="#fff" />
      <rect width="24" height="5.3" fill="#CE1126" />
      <rect y="10.7" width="24" height="5.3" fill="#111" />
      <path d="M12 5.7 13 8l-1 .8 1 .8-.2 1.4-1.1-.8-1.1.8-.2-1.4 1-.8-1-.8Z" fill="#C09300" />
      <rect x="0.5" y="0.5" width="23" height="15" rx="2" fill="none" stroke="rgba(0,0,0,.12)" />
    </svg>
  );
}
function FlagIN({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
      <rect width="24" height="16" rx="2" fill="#fff" />
      <rect width="24" height="5.3" fill="#FF9933" />
      <rect y="10.7" width="24" height="5.3" fill="#138808" />
      <circle cx="12" cy="8" r="2.1" fill="none" stroke="#000080" strokeWidth="0.7" />
      {Array.from({ length: 8 }).map((_, index) => {
        const angle = (index / 8) * Math.PI * 2;
        return (
          <line
            key={index}
            x1="12"
            y1="8"
            x2={12 + Math.cos(angle) * 2.1}
            y2={8 + Math.sin(angle) * 2.1}
            stroke="#000080"
            strokeWidth="0.3"
          />
        );
      })}
      <rect x="0.5" y="0.5" width="23" height="15" rx="2" fill="none" stroke="rgba(0,0,0,.12)" />
    </svg>
  );
}

const FLAGS: Record<CurrencyCode, (p: { className?: string }) => ReactElement> = {
  NGN: FlagNG,
  USD: FlagUS,
  EUR: FlagEU,
  GBP: FlagGB,
  BRL: FlagBR,
  CNY: FlagCN,
  EGP: FlagEG,
  INR: FlagIN,
};

const ORDER: CurrencyCode[] = ["NGN", "USD", "EUR", "GBP", "BRL", "CNY", "EGP", "INR"];

export function CurrencySelect({
  className = "",
  variant = "light",
  align = "right",
}: {
  className?: string;
  variant?: "light" | "dark";
  align?: "left" | "right";
}) {
  const { currency, setCurrency, options } = useCurrency();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [pos, setPos] = useState<{ left: number; top: number; width: number; maxHeight: number } | null>(null);

  // Place the panel in the viewport. It is rendered in a portal on <body>, so it
  // is not clipped by the header or any parent, and it is kept inside the screen
  // edges on every viewport width.
  const place = useCallback(() => {
    const button = buttonRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const edge = 8;
    const gap = 8;
    const width = Math.min(320, vw - edge * 2);
    let left = align === "right" ? rect.right - width : rect.left;
    left = Math.max(edge, Math.min(left, vw - edge - width));
    const below = vh - rect.bottom - gap - edge;
    const above = rect.top - gap - edge;
    const openAbove = below < 260 && above > below;
    const maxHeight = Math.max(160, Math.min(openAbove ? above : below, 460));
    const top = openAbove ? Math.max(edge, rect.top - gap - maxHeight) : rect.bottom + gap;
    setPos({ left: Math.round(left), top: Math.round(top), width: Math.round(width), maxHeight: Math.round(maxHeight) });
  }, [align]);

  const available = useMemo(() => ORDER.filter((code) => options.includes(code)), [options]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return available;
    return available.filter((code) => {
      const item = CURRENCY_META[code];
      return `${code} ${item.name} ${item.symbol}`.toLowerCase().includes(q);
    });
  }, [available, query]);

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onMove = () => place();
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(Math.max(0, available.indexOf(currency)));
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (wrapRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, available, currency]);

  if (available.length === 0) return null;

  const meta = CURRENCY_META[currency];
  const Flag = FLAGS[currency];

  function choose(code: CurrencyCode) {
    setCurrency(code);
    setOpen(false);
    buttonRef.current?.focus();
  }

  function onInputKey(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => (shown.length ? (i + 1) % shown.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => (shown.length ? (i - 1 + shown.length) % shown.length : 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (shown[active]) choose(shown[active]);
    } else if (event.key === "Home") {
      event.preventDefault();
      setActive(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActive(Math.max(0, shown.length - 1));
    }
  }

  const trigger =
    variant === "dark"
      ? "border-white/15 bg-white/10 text-white hover:bg-white/15"
      : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-primary-light/60";

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={`Display currency: ${meta.name}. Change currency`}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex h-10 w-full items-center gap-1.5 whitespace-nowrap rounded-xl border px-2.5 text-[13px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:gap-2 sm:px-3 ${trigger}`}
      >
        <Flag className="h-4 w-6 shrink-0" />
        <span className="tabular-nums">{currency}</span>
        <span className="font-medium text-muted-foreground/80">{meta.symbol}</span>
        <ChevronDown
          className={`ml-auto h-4 w-4 shrink-0 opacity-60 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {open &&
        pos &&
        createPortal(
        <div
          ref={panelRef}
          style={{ left: pos.left, top: pos.top, width: pos.width, maxHeight: pos.maxHeight }}
          className="fixed z-[80] flex flex-col overflow-hidden rounded-2xl border border-border bg-popover p-1.5 shadow-2xl shadow-black/10 animate-float-up"
        >
          <div className="relative p-1">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={onInputKey}
              placeholder="Search currency or country"
              aria-label="Search currencies"
              autoComplete="off"
              className="h-11 w-full rounded-lg border border-input bg-background pl-8 pr-10 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:h-9 sm:text-sm"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear currency search"
                className="absolute right-0.5 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-secondary"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <p className="px-3 pb-1 pt-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Display currency
          </p>

          <ul
            id={listId}
            role="listbox"
            aria-label="Choose display currency"
            aria-activedescendant={shown[active] ? `${listId}-${shown[active]}` : undefined}
            className="min-h-0 flex-1 overflow-y-auto"
            style={{ maxHeight: Math.max(96, pos.maxHeight - 124) }}
          >
            {shown.length === 0 ? (
              <li className="px-3 py-6 text-center text-sm text-muted-foreground">No currency matches.</li>
            ) : (
              shown.map((code, index) => {
                const item = CURRENCY_META[code];
                const ItemFlag = FLAGS[code];
                const selected = code === currency;
                return (
                  <li key={code} id={`${listId}-${code}`} role="option" aria-selected={selected}>
                    <button
                      type="button"
                      tabIndex={-1}
                      onMouseEnter={() => setActive(index)}
                      onClick={() => choose(code)}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                        selected ? "bg-primary-light" : active === index ? "bg-secondary" : "hover:bg-secondary"
                      }`}
                    >
                      <ItemFlag className="h-5 w-7 shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-1.5">
                          <span className="text-sm font-bold text-foreground">{code}</span>
                          <span className="text-xs font-semibold text-muted-foreground">{item.symbol}</span>
                        </span>
                        <span className="block break-words text-xs text-muted-foreground">{item.name}</span>
                      </span>
                      {selected ? (
                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-white">
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        </span>
                      ) : (
                        <span className="h-6 w-6 shrink-0" />
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
          <p className="mt-1 border-t border-border px-3 pb-1 pt-2 text-[10px] leading-relaxed text-muted-foreground">
            Prices convert at the current rate. Your wallet balance stays in its own currency.
          </p>
        </div>,
        document.body,
      )}
    </div>
  );
}
