import { useMemo, useState, type ReactNode } from "react";
import { ArrowUpDown, Check, Search, SlidersHorizontal, X } from "lucide-react";
import { BrandIcon } from "@/components/BrandIcon";
import { useCurrency } from "@/components/CurrencyProvider";
import type { MarketplaceService } from "@/lib/marketplace/marketplace.functions";

type SortKey = "default" | "price_asc" | "price_desc" | "fastest";

const SORT_LABELS: Record<SortKey, string> = {
  default: "Recommended",
  price_asc: "Lowest price",
  price_desc: "Highest price",
  fastest: "Fastest delivery",
};

function deliveryMinutes(service: MarketplaceService): number | null {
  const text = `${service.delivery_time ?? ""} ${service.avg_time ?? ""}`.toLowerCase();
  if (!text.trim()) return null;
  const hours = text.match(/(\d+(?:\.\d+)?)\s*(hour|hr|h)\b/);
  const days = text.match(/(\d+(?:\.\d+)?)\s*(day|d)\b/);
  const minutes = text.match(/(\d+(?:\.\d+)?)\s*(minute|min|m)\b/);
  if (minutes) return Number(minutes[1]);
  if (hours) return Number(hours[1]) * 60;
  if (days) return Number(days[1]) * 1440;
  return null;
}

function shortRef(id: string) {
  return `AB-${id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

export function ServiceBrowser({
  services,
  platform,
  subcategory,
  selectedId,
  onSelect,
}: {
  services: MarketplaceService[];
  platform: string;
  subcategory: string;
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const { format } = useCurrency();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("default");
  const [refillOnly, setRefillOnly] = useState(false);
  const [guaranteedOnly, setGuaranteedOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = services.filter((s) => {
      if (platform !== "All Services" && s.platform !== platform) return false;
      if (subcategory !== "All" && s.subcategory !== subcategory) return false;
      if (refillOnly && !s.refill) return false;
      if (guaranteedOnly && !s.refill && !s.retention) return false;
      if (!q) return true;
      return `${s.display_name} ${s.category ?? ""} ${s.subcategory} ${shortRef(s.id)}`
        .toLowerCase()
        .includes(q);
    });
    if (sort === "price_asc") list = [...list].sort((a, b) => a.price_per_1k_ngn - b.price_per_1k_ngn);
    if (sort === "price_desc") list = [...list].sort((a, b) => b.price_per_1k_ngn - a.price_per_1k_ngn);
    if (sort === "fastest") {
      list = [...list].sort((a, b) => {
        const x = deliveryMinutes(a) ?? Number.MAX_SAFE_INTEGER;
        const y = deliveryMinutes(b) ?? Number.MAX_SAFE_INTEGER;
        return x - y;
      });
    }
    return list;
  }, [services, platform, subcategory, query, sort, refillOnly, guaranteedOnly]);

  const activeFilters = (refillOnly ? 1 : 0) + (guaranteedOnly ? 1 : 0);

  function reset() {
    setQuery("");
    setSort("default");
    setRefillOnly(false);
    setGuaranteedOnly(false);
  }

  return (
    <section className="min-w-0 space-y-3" aria-label="Available services">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search service, keyword or reference"
            aria-label="Search services"
            className="h-11 w-full rounded-xl border border-input bg-card pl-10 pr-9 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-secondary"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex gap-2">
          <label className="relative inline-flex h-11 items-center gap-2 rounded-xl border border-input bg-card px-3 text-sm">
            <ArrowUpDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <span className="sr-only">Sort services</span>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as SortKey)}
              className="-mr-1 cursor-pointer appearance-none bg-transparent pr-4 font-medium outline-none"
            >
              {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
                <option key={key} value={key}>
                  {SORT_LABELS[key]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-expanded={filtersOpen}
            className={`inline-flex h-11 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors ${
              filtersOpen || activeFilters ? "border-primary bg-primary-light text-primary-dark" : "border-input bg-card hover:border-primary/40"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            Filters
            {activeFilters > 0 && (
              <span className="grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">
                {activeFilters}
              </span>
            )}
          </button>
        </div>
      </div>

      {filtersOpen && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-secondary/60 p-3">
          <FilterToggle active={refillOnly} onClick={() => setRefillOnly((v) => !v)} label="Refill available" />
          <FilterToggle active={guaranteedOnly} onClick={() => setGuaranteedOnly((v) => !v)} label="Guaranteed" />
          <button
            type="button"
            onClick={reset}
            className="ml-auto text-xs font-semibold text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            Reset
          </button>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 px-0.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {visible.length.toLocaleString()} service{visible.length === 1 ? "" : "s"}
          {subcategory !== "All" ? ` in ${subcategory}` : platform !== "All Services" ? ` on ${platform}` : ""}
        </p>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-12 text-center">
          <p className="text-sm font-semibold">No service matches this view.</p>
          <p className="mt-1 text-sm text-muted-foreground">Try another category, or clear the search and filters.</p>
          <button type="button" onClick={reset} className="btn-secondary mt-4 h-10 px-4 text-sm">
            Clear all
          </button>
        </div>
      ) : (
        <ul className="space-y-2">
          {visible.map((service) => {
            const active = service.id === selectedId;
            return (
              <li key={service.id}>
                <button
                  type="button"
                  onClick={() => onSelect(service.id)}
                  aria-pressed={active}
                  className={`group flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                    active
                      ? "border-primary bg-primary-light shadow-sm"
                      : "border-border bg-card hover:border-primary/40 hover:shadow-md hover:shadow-black/[0.04]"
                  }`}
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-border bg-secondary">
                    <BrandIcon name={service.platform} className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold text-foreground">{service.display_name}</span>
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted-foreground">
                      <span className="font-medium text-slate">{service.subcategory}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{service.min_order.toLocaleString()}–{service.max_order.toLocaleString()}</span>
                      {service.refill && <Badge>Refill</Badge>}
                      {service.delivery_time && <span className="truncate">Delivery: {service.delivery_time}</span>}
                      <span className="font-mono text-[10px] text-muted-foreground/80">{shortRef(service.id)}</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-bold tabular-nums text-foreground">{format(service.price_per_1k_ngn)}</span>
                    <span className="block text-[10px] text-muted-foreground">per 1,000</span>
                  </span>
                  <span
                    className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border transition-colors ${
                      active ? "border-primary bg-primary text-white" : "border-border text-transparent group-hover:border-primary/40"
                    }`}
                    aria-hidden="true"
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
      {children}
    </span>
  );
}

function FilterToggle({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
        active ? "border-primary bg-card text-primary-dark" : "border-border bg-card text-muted-foreground hover:text-foreground"
      }`}
    >
      <span className={`grid h-3.5 w-3.5 place-items-center rounded-[4px] border ${active ? "border-primary bg-primary text-white" : "border-input"}`}>
        {active && <Check className="h-2.5 w-2.5" strokeWidth={4} />}
      </span>
      {label}
    </button>
  );
}
