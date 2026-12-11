import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { BrandIcon } from "@/components/BrandIcon";
import { ALL_CATEGORIES, compareCategories } from "@/lib/marketplace/taxonomy";

export type PlatformItem = { key: string; icon: string; count: number };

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
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6" role="group" aria-label="Social media platform">
      {all.map((item) => {
        const active = value === item.key;
        return (
          <button
            key={item.key}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(item.key)}
            className={`group flex min-w-0 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all ${
              active
                ? "border-primary bg-primary-light shadow-sm"
                : "border-border bg-card hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md hover:shadow-black/[0.04]"
            }`}
          >
            <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg border transition-colors ${active ? "border-primary/25 bg-card" : "border-border bg-secondary group-hover:bg-card"}`}>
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
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const total = items.reduce((sum, item) => sum + item.count, 0);
  const all = useMemo(
    () => [{ key: ALL_CATEGORIES, count: total }, ...items].sort((a, b) =>
      a.key === ALL_CATEGORIES ? -1 : b.key === ALL_CATEGORIES ? 1 : compareCategories(a.key, b.key),
    ),
    [items, total],
  );
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? all.filter((item) => item.key.toLowerCase().includes(q)) : all;
  }, [all, query]);

  useEffect(() => {
    if (!open) return;
    const index = shown.findIndex((item) => item.key === value);
    setActive(index < 0 ? 0 : index);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    const onDown = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, shown, value]);

  function choose(key: string) {
    onChange(key);
    setOpen(false);
    setQuery("");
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
      if (shown[active]) choose(shown[active].key);
    }
  }

  return (
    <div ref={wrapRef} className="relative min-w-0">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-12 w-full min-w-0 items-center gap-3 rounded-xl border border-input bg-card px-3.5 text-left transition-colors hover:border-primary/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 sm:max-w-md"
      >
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary-light text-[11px] font-black text-primary-dark">
          {value === ALL_CATEGORIES ? "ALL" : "CAT"}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Category</span>
          <span className="block truncate text-[13px] font-semibold text-foreground">
            {value === ALL_CATEGORIES ? `${platformLabel} · all categories` : value}
          </span>
        </span>
        <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold tabular-nums text-muted-foreground">
          {value === ALL_CATEGORIES ? total.toLocaleString() : (items.find((i) => i.key === value)?.count ?? 0).toLocaleString()}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute left-0 z-40 mt-2 w-full overflow-hidden rounded-2xl border border-border bg-popover shadow-2xl shadow-black/10 sm:max-w-md">
          <div className="relative border-b border-border p-2">
            <Search className="absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => { setQuery(event.target.value); setActive(0); }}
              onKeyDown={onInputKey}
              placeholder={`Search ${platformLabel} categories`}
              className="h-9 w-full rounded-lg border border-input bg-background pl-9 pr-8 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              aria-label="Search categories"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label="Clear category search" className="absolute right-5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-secondary">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <ul role="listbox" aria-label={`${platformLabel} categories`} className="max-h-72 overflow-y-auto p-1.5">
            {shown.length === 0 ? (
              <li className="px-3 py-6 text-center text-sm text-muted-foreground">No category matches.</li>
            ) : (
              shown.map((item, index) => {
                const selected = item.key === value;
                return (
                  <li key={item.key} role="option" aria-selected={selected}>
                    <button
                      type="button"
                      onMouseEnter={() => setActive(index)}
                      onClick={() => choose(item.key)}
                      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${selected ? "bg-primary-light font-semibold text-primary-dark" : index === active ? "bg-secondary text-foreground" : "text-slate hover:bg-secondary"}`}
                    >
                      <span className="min-w-0 flex-1 truncate">{item.key}</span>
                      <span className="text-[11px] tabular-nums text-muted-foreground">{item.count}</span>
                      {selected && <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={3} />}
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
