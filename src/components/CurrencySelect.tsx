import { useEffect, useId, useMemo, useRef, useState, type ReactElement } from "react";
import { Check, ChevronDown } from "lucide-react";
import { useCurrency } from "./CurrencyProvider";
import { CURRENCY_META, type CurrencyCode } from "@/lib/currency";

/**
 * Premium currency picker.
 *
 * A custom listbox, not a native <select>: flags, code, symbol, full name,
 * keyboard control, click-outside and Escape, with the chosen row ticked.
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

const FLAGS: Record<CurrencyCode, (p: { className?: string }) => ReactElement> = {
  NGN: FlagNG,
  USD: FlagUS,
  GBP: FlagGB,
};

const ORDER: CurrencyCode[] = ["NGN", "USD", "GBP"];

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
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listId = useId();

  const shown = useMemo(
    () => ORDER.filter((code) => options.includes(code)),
    [options],
  );

  useEffect(() => {
    if (!open) return;
    setActive(Math.max(0, shown.indexOf(currency)));
    const onDown = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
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
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, shown, currency]);

  if (shown.length === 0) return null;

  const meta = CURRENCY_META[currency];
  const Flag = FLAGS[currency];

  function choose(code: CurrencyCode) {
    setCurrency(code);
    setOpen(false);
    buttonRef.current?.focus();
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (!open) {
      if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => (i + 1) % shown.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => (i - 1 + shown.length) % shown.length);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      choose(shown[active]);
    } else if (event.key === "Home") {
      event.preventDefault();
      setActive(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActive(shown.length - 1);
    }
  }

  const trigger =
    variant === "dark"
      ? "border-white/15 bg-white/10 text-white hover:bg-white/15"
      : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-primary-light/60";

  return (
    <div ref={wrapRef} className={`relative ${className}`} onKeyDown={onKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={`Display currency: ${meta.name}. Change currency`}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex h-10 w-full items-center gap-2 rounded-xl border px-3 text-[13px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${trigger}`}
      >
        <Flag className="h-4 w-6 shrink-0" />
        <span className="tabular-nums">{currency}</span>
        <span className="text-muted-foreground/80 font-medium">{meta.symbol}</span>
        <ChevronDown
          className={`ml-auto h-4 w-4 shrink-0 opacity-60 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Choose display currency"
          aria-activedescendant={`${listId}-${shown[active]}`}
          className={`absolute z-50 mt-2 w-[min(19rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-border bg-popover p-1.5 shadow-2xl shadow-black/10 animate-float-up ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          <li className="px-3 pb-1.5 pt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Display currency
          </li>
          {shown.map((code, index) => {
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
                    <span className="block truncate text-xs text-muted-foreground">{item.name}</span>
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
          })}
          <li className="mt-1 border-t border-border px-3 pb-1 pt-2 text-[10px] leading-relaxed text-muted-foreground">
            Prices convert at the current rate. Your wallet is charged in Naira.
          </li>
        </ul>
      )}
    </div>
  );
}
