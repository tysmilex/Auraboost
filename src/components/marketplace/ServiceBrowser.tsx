import { useMemo, useState, type ReactNode } from "react";
import { ArrowUpDown, Check, Search, SlidersHorizontal, Star, X } from "lucide-react";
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

function speedOrder(service: MarketplaceService): number {
  return service.facts.speedPerDay ?? -1;
}

export function ServiceBrowser({
  services,
  platform,
  subcategory,
  selectedId,
  onSelect,
  favouriteIds,
  onToggleFavourite,
}: {
  services: MarketplaceService[];
  platform: string;
  subcategory: string;
  selectedId: string;
  onSelect: (id: string) => void;
  favouriteIds: Set<string>;
  onToggleFavourite: (id: string) => void;
}) {
  const { format } = useCurrency();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("default");
  const [guaranteeOnly, setGuaranteeOnly] = useState(false);
  const [favouritesOnly, setFavouritesOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = services.filter((s) => {
      if (platform !== "All Services" && s.platform !== platform) return false;
      if (subcategory !== "All categories" && s.subcategory !== subcategory) return false;
      if (guaranteeOnly && s.guarantee_text.toLowerCase() === "no") return false;
      if (favouritesOnly && !favouriteIds.has(s.id)) return false;
      if (!q) return true;
      return `${s.display_name} ${s.category ?? ""} ${s.subcategory} ${s.supplier_id}`
        .toLowerCase()
        .includes(q);
    });
    if (sort === "price_asc") list = [...list].sort((a, b) => a.price_per_1k_ngn - b.price_per_1k_ngn);
    if (sort === "price_desc") list = [...list].sort((a, b) => b.price_per_1k_ngn - a.price_per_1k_ngn);
    if (sort === "fastest") list = [...list].sort((a, b) => speedOrder(b) - speedOrder(a));
    return list;
  }, [services, platform, subcategory, query, sort, guaranteeOnly, favouritesOnly, favouriteIds]);

  const activeFilters = (guaranteeOnly ? 1 : 0) + (favouritesOnly ? 1 : 0);

  function reset() {
    setQuery("");
    setSort("default");
    setGuaranteeOnly(false);
    setFavouritesOnly(false);
  }

  return (
    <section className="min-w-0 space-y-3" aria-label="Choose a service">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">Choose a service</h2>
          <p className="text-[11px] text-muted-foreground">
            {visible.length.toLocaleString()} service{visible.length === 1 ? "" : "s"}
            {subcategory !== "All categories" ? ` in ${subcategory}` : platform !== "All Services" ? ` on ${platform}` : ""}
          </p>
        </div>
        <span className="shrink-0 text-[11px] text-muted-foreground">Step 3 of 4</span>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Search ${platform === "All Services" ? "all services" : platform} by name or ID`}
            aria-label="Search services"
            className="h-12 w-full rounded-xl border border-input bg-card pl-10 pr-12 text-base outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25 sm:h-11 sm:text-sm"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-0.5 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-secondary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex gap-2">
          <label className="relative inline-flex h-12 items-center gap-2 rounded-xl border border-input bg-card px-3 text-sm sm:h-11">
            <ArrowUpDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <span className="sr-only">Sort services</span>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as SortKey)}
              className="-mr-1 cursor-pointer appearance-none rounded bg-transparent pr-4 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
            aria-controls="service-filters"
            className={`inline-flex h-12 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors sm:h-11 ${
              filtersOpen || activeFilters ? "border-primary bg-primary-light text-primary-dark" : "border-input bg-card hover:border-primary/40"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            Filters
            {activeFilters > 0 && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                {activeFilters}
              </span>
            )}
          </button>
        </div>
      </div>

      {filtersOpen && (
        <div id="service-filters" className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-secondary/60 p-3">
          <FilterToggle
            active={guaranteeOnly}
            onClick={() => setGuaranteeOnly((v) => !v)}
            label="With guarantee"
          />
          <FilterToggle
            active={favouritesOnly}
            onClick={() => setFavouritesOnly((v) => !v)}
            label="Favourites"
            icon={<Star className={`h-3 w-3 ${favouritesOnly ? "fill-current" : ""}`} aria-hidden="true" />}
          />
          <button
            type="button"
            onClick={reset}
            className="ml-auto inline-flex min-h-11 items-center px-2 text-xs font-semibold text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            Reset
          </button>
        </div>
      )}

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-12 text-center">
          <p className="text-sm font-semibold">No service matches this view.</p>
          <p className="mt-1 text-sm text-muted-foreground">Try another category, or clear the search and filters.</p>
          <button type="button" onClick={reset} className="btn-secondary mt-4 h-11 px-4 text-sm">
            Clear all
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-border bg-card">
          <ul className="divide-y divide-border">
            {visible.map((service) => {
              const active = service.id === selectedId;
              const favourite = favouriteIds.has(service.id);
              return (
                <li key={service.id} className={active ? "bg-primary-light" : "bg-card"}>
                  <div
                    className={`relative flex w-full items-start gap-2.5 p-3.5 transition-colors sm:p-3 ${
                      active ? "" : "hover:bg-secondary/50"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelect(service.id)}
                      aria-pressed={active}
                      className="min-w-0 flex-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded"
                    >
                      {/* Mobile: stacked layout so no service text is cut off. */}
                      <span className="flex flex-col gap-2 pr-12 sm:hidden">
                        <span className="flex flex-wrap items-start justify-between gap-x-2 gap-y-2">
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border bg-secondary">
                              <BrandIcon name={service.platform} className="h-4 w-4" />
                            </span>
                            <span className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] font-bold text-foreground">
                              ID {service.supplier_id}
                            </span>
                          </span>
                          <span className="flex shrink-0 items-start gap-2">
                            <span className="text-right">
                              <span className="block text-[12px] font-bold tabular-nums text-foreground">
                                {format(service.price_per_1k_ngn)}
                              </span>
                              <span className="block text-[10px] text-muted-foreground">per 1,000</span>
                            </span>
                            <span
                              className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border transition-colors ${
                                active ? "border-primary bg-primary text-primary-foreground" : "border-border text-transparent"
                              }`}
                              aria-hidden="true"
                            >
                              <Check className="h-3 w-3" strokeWidth={3} />
                            </span>
                          </span>
                        </span>
                        <span className="block break-words text-[13px] font-semibold leading-snug text-foreground">
                          {service.display_name}
                        </span>
                        <span className="block break-words text-[11px] leading-snug text-muted-foreground">
                          {service.platform} · {service.subcategory}
                        </span>
                        <span className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
                          {service.guarantee_text.toLowerCase() !== "no" && <Badge>{service.guarantee_text}</Badge>}
                          {service.facts.speed && <span>{service.facts.speed}</span>}
                          {service.facts.drop && <span>{service.facts.drop}</span>}
                        </span>
                      </span>

                      {/* Desktop: single-row layout with full wrapping text. */}
                      <span className="hidden w-full items-start gap-3 sm:flex">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border bg-secondary">
                          <BrandIcon name={service.platform} className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block break-words text-[13px] font-semibold leading-snug text-foreground">
                            {service.display_name}
                          </span>
                          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-muted-foreground">
                            <span className="rounded border border-border bg-card px-1.5 py-0.5 font-mono font-bold text-foreground">
                              ID {service.supplier_id}
                            </span>
                            <span className="break-words">{service.platform} · {service.subcategory}</span>
                            {service.guarantee_text.toLowerCase() !== "no" && <Badge>{service.guarantee_text}</Badge>}
                            {service.facts.speed && <span>{service.facts.speed}</span>}
                            {service.facts.drop && <span>{service.facts.drop}</span>}
                          </span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className="block text-[12px] font-bold tabular-nums text-foreground">
                            {format(service.price_per_1k_ngn)}
                          </span>
                          <span className="block text-[10px] text-muted-foreground">per 1,000</span>
                        </span>
                        <span
                          className={`mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full border transition-colors ${
                            active ? "border-primary bg-primary text-primary-foreground" : "border-border text-transparent"
                          }`}
                          aria-hidden="true"
                        >
                          <Check className="h-3 w-3" strokeWidth={3} />
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavourite(service.id)}
                      aria-label={favourite ? `Remove ${service.display_name} from favourites` : `Save ${service.display_name} to favourites`}
                      aria-pressed={favourite}
                      className="absolute right-1.5 top-1.5 z-10 grid h-11 w-11 shrink-0 place-items-center rounded-full sm:static sm:right-auto sm:top-auto sm:z-auto sm:mt-0 sm:h-11 sm:w-11"
                    >
                      <span
                        className={`grid h-8 w-8 place-items-center rounded-full border transition-colors ${
                          favourite
                            ? "border-amber-300 bg-amber-50 text-amber-600 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                            : "border-border text-muted-foreground hover:border-amber-300 hover:text-amber-600"
                        }`}
                      >
                        <Star className={`h-4 w-4 ${favourite ? "fill-current" : ""}`} aria-hidden="true" />
                      </span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
      {children}
    </span>
  );
}

function FilterToggle({
  active,
  onClick,
  label,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  icon?: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
        active ? "border-primary bg-card text-primary-dark" : "border-border bg-card text-muted-foreground hover:text-foreground"
      }`}
    >
      <span className={`grid h-3.5 w-3.5 place-items-center rounded-[4px] border ${active ? "border-primary bg-primary text-primary-foreground" : "border-input"}`}>
        {active && <Check className="h-2.5 w-2.5" strokeWidth={4} aria-hidden="true" />}
      </span>
      {icon}
      {label}
    </button>
  );
}
