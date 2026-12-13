import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { BrandIcon } from "@/components/BrandIcon";
import { ALL_CATEGORIES, compareCategories } from "@/lib/marketplace/taxonomy";

export type PlatformItem = { key: string; icon: string; count: number };

/** Selectable platform cards: icon, name, live service count. */
export function PlatformGrid({
  items,
  value,
  onChange,
  totalCount,
}: {
  items: PlatformItem[];
  value: string;
  onChange: (key: string) => void;
  totalCount: number;
}) {
  const all = [{ key: "All Services", icon: "All", count: totalCount }, ...items];
  return (
    <div
      className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6"
      role="group"
      aria-label="Social media platform"
    >
      {all.map((item) => {
        const active = value === item.key;
        return (
          <button
            key={item.key}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(item.key)}
            className={`group flex min-w-0 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors ${
              active
                ? "border-primary bg-primary-light shadow-sm"
                : "border-border bg-card hover:border-primary/40 hover:bg-secondary"
            }`}
          >
            <span
              className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg border transition-colors ${
                active ? "border-primary/25 bg-card" : "border-border bg-secondary group-hover:bg-card"
              }`}
            >
              <BrandIcon name={item.icon} className="h-[18px] w-[18px]" />
            </span>
            <span className="min-w-0">
              <span className={`block truncate text-[13px] font-semibold ${active ? "text-primary-dark" : "text-foreground"}`}>
                {item.key === "All Services" ? "All" : item.key}
              </span>
              <span className="block text-[11px] text-muted-foreground">
                {item.count.toLocaleString()} service{item.count === 1 ? "" : "s"}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Category picker as one searchable dropdown.
 *
 * Replaces the wall of orange chips. The trigger names the current category and
 * its service count. The list is scrollable, searchable and shows every
 * category with its own count; only the selected row uses the brand colour.
 */
export function CategorySelect({
  items,
  value,
  onChange,
  platformLabel,
}: {
  items: { key: string; count: number }[];
  value: string;
  onChange: (key: string) => void;
  platformLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const total = items.reduce((sum, item) => sum + item.count, 0);
  const all = useMemo(
    () =>
      [{ key: ALL_CATEGORIES, count: total }, ...items].sort((a, b) =>
        a.key === ALL_CATEGORIES ? -1 : b.key === ALL_CATEGORIES ? 1 : compareCategories(a.key, b.key),
      ),
    [items, total],
  );

  const current = all.find((item) => item.key === value) ?? all[0];
  const currentLabel = current?.key === ALL_CATEGORIES ? "All Categories" : current?.key ?? "All Categories";

  const q = query.trim().toLowerCase();
  const shown = q ? all.filter((item) => item.key.toLowerCase().includes(q)) : all;

  useEffect(() => {
    if (!open) return;
    setQuery("");
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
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
      window.clearTimeout(timer);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function choose(key: string) {
    onChange(key);
    setOpen(false);
    buttonRef.current?.focus();
  }

  return (
    <div ref={wrapRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-12 w-full items-center gap-3 rounded-xl border border-white/10 bg-charcoal px-3.5 text-left text-white transition-colors hover:border-primary/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{currentLabel}</span>
        <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-white/75 tabular-nums">
          {(current?.count ?? 0).toLocaleString()} service{(current?.count ?? 0) === 1 ? "" : "s"}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-white/60 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="absolute z-40 mt-2 w-full overflow-hidden rounded-xl border border-white/10 bg-[#171717] shadow-2xl shadow-black/40 animate-float-up">
          <div className="relative border-b border-white/10 p-2">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`Search ${platformLabel} categories`}
              aria-label="Search categories"
              autoComplete="off"
              className="h-9 w-full rounded-lg border border-white/10 bg-white/5 pl-9 pr-8 text-sm text-white outline-none placeholder:text-white/40 focus:border-primary"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear category search"
                className="absolute right-4 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-white/50 hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <ul role="listbox" aria-label={`${platformLabel} categories`} className="max-h-[19rem] overflow-y-auto p-1.5">
            {shown.length === 0 ? (
              <li className="px-3 py-6 text-center text-sm text-white/50">No category matches.</li>
            ) : (
              shown.map((item) => {
                const selected = item.key === value;
                const label = item.key === ALL_CATEGORIES ? "All Categories" : item.key;
                return (
                  <li key={item.key} role="option" aria-selected={selected}>
                    <button
                      type="button"
                      onClick={() => choose(item.key)}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
                        selected ? "bg-primary/15 text-white" : "text-white/80 hover:bg-white/5"
                      }`}
                    >
                      <span
                        className={`h-5 w-1 shrink-0 rounded-full ${selected ? "bg-primary" : "bg-transparent"}`}
                        aria-hidden="true"
                      />
                      <span className={`min-w-0 flex-1 truncate text-[13px] ${selected ? "font-semibold" : "font-medium"}`}>
                        {label}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                          selected ? "bg-primary text-white" : "bg-white/10 text-white/60"
                        }`}
                      >
                        {item.count.toLocaleString()}
                      </span>
                      {selected && <Check className="h-4 w-4 shrink-0 text-primary" strokeWidth={3} />}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
