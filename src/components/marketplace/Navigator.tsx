import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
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
            className={`group flex min-w-0 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all ${
              active
                ? "border-primary bg-primary-light shadow-sm"
                : "border-border bg-card hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md hover:shadow-black/[0.04]"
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
 * Category chips. Every category stays visible, so a customer always sees the
 * full list next to the one that is selected. The selected chip uses the brand
 * colour and a ring; every other chip keeps normal text contrast.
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
  const [query, setQuery] = useState("");
  const total = items.reduce((sum, item) => sum + item.count, 0);
  const all = useMemo(
    () =>
      [{ key: ALL_CATEGORIES, count: total }, ...items].sort((a, b) =>
        a.key === ALL_CATEGORIES ? -1 : b.key === ALL_CATEGORIES ? 1 : compareCategories(a.key, b.key),
      ),
    [items, total],
  );
  const q = query.trim().toLowerCase();
  const shown = q ? all.filter((item) => item.key.toLowerCase().includes(q)) : all;

  return (
    <div className="rounded-2xl border border-border bg-card p-2.5">
      {all.length > 12 && (
        <div className="relative mb-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Search ${platformLabel} categories`}
            aria-label="Search categories"
            className="h-9 w-full rounded-lg border border-input bg-background pl-9 pr-8 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear category search"
              className="absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-secondary"
            >
            <X className="h-3.5 w-3.5" />
          </button>
          )}
        </div>
      )}
      <div role="listbox" aria-label={`${platformLabel} categories`} className="flex max-h-[196px] flex-wrap gap-1.5 overflow-y-auto pr-1">
        {shown.length === 0 ? (
          <p className="px-2 py-4 text-sm text-muted-foreground">No category matches.</p>
        ) : (
          shown.map((item) => {
            const selected = item.key === value;
            return (
              <button
                key={item.key}
                type="button"
                role="option"
                aria-selected={selected}
                aria-pressed={selected}
                onClick={() => onChange(item.key)}
                className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 	{
                  selected
                    ? "border-primary bg-primary text-white shadow-sm ring-2 ring-primary/25"
                    : "border-input bg-background text-foreground hover:border-primary/55 hover:bg-secondary"
                }`}
              >
                <span className="truncate">{item.key}</span>
                <span
                  className={`shrink-0 rounded-full px-1.5 text-[10px] tabular-nums ${
                    selected ? "bg-white/20 text-white" : "bg-secondary text-slate"
                  }`}
                >
                  {item.count.toLocaleString()}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
