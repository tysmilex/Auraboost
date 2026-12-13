import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUpDown, ChevronDown, Loader2, Search, ShoppingBag, X } from "lucide-react";
import { useCurrency } from "@/components/CurrencyProvider";
import { PlatformGrid, type PlatformItem } from "@/components/marketplace/Navigator";
import { getMarketplaceCatalogue, type MarketplaceService } from "@/lib/marketplace/marketplace.functions";
import { ALL_PLATFORMS, PLATFORMS, compareCategories } from "@/lib/marketplace/taxonomy";

export const Route = createFileRoute("/_authenticated/services-catalog")({
  head: () => ({ meta: [{ title: "Services | AuraBoost" }] }),
  component: ServicesCatalog,
});

type SortKey = "recommended" | "price_asc" | "price_desc" | "recent";

const SORT_LABELS: Record<SortKey, string> = {
  recommended: "Recommended",
  price_asc: "Lowest Price",
  price_desc: "Highest Price",
  recent: "Recently Added",
};

function sortServices(list: MarketplaceService[], sort: SortKey): MarketplaceService[] {
  const copy = [...list];
  if (sort === "price_asc") return copy.sort((a, b) => a.price_per_1k_ngn - b.price_per_1k_ngn);
  if (sort === "price_desc") return copy.sort((a, b) => b.price_per_1k_ngn - a.price_per_1k_ngn);
  if (sort === "recent") {
    return copy.sort((a, b) => Number(b.supplier_id) - Number(a.supplier_id));
  }
  return copy.sort((a, b) => a.display_name.localeCompare(b.display_name, "en"));
}

function ServicesCatalog() {
  const { format } = useCurrency();
  const navigate = useNavigate();
  const listFn = useServerFn(getMarketplaceCatalogue);
  const { data, isLoading } = useQuery({
    queryKey: ["marketplace"],
    queryFn: () => listFn({}),
    staleTime: 5 * 60_000,
  });
  const services = useMemo<MarketplaceService[]>(() => data?.services ?? [], [data?.services]);

  const [platform, setPlatform] = useState(ALL_PLATFORMS);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("recommended");
  const [openKeys, setOpenKeys] = useState<Set<string>>(new Set());

  const platformItems = useMemo<PlatformItem[]>(() => {
    const counts = new Map<string, number>();
    for (const service of services) counts.set(service.platform, (counts.get(service.platform) ?? 0) + 1);
    const ordered = PLATFORMS.filter((def) => counts.has(def.key)).map((def) => ({
      key: def.key,
      icon: def.icon,
      count: counts.get(def.key) ?? 0,
    }));
    for (const [key, count] of counts) {
      if (!ordered.some((item) => item.key === key)) ordered.push({ key, icon: key, count });
    }
    return ordered;
  }, [services]);

  const found = useMemo(() => {
    const q = query.trim().toLowerCase();
    return services.filter((service) => {
      if (platform !== ALL_PLATFORMS && service.platform !== platform) return false;
      if (!q) return true;
      return `${service.display_name} ${service.supplier_id} ${service.platform} ${service.subcategory} ${
        service.category ?? ""
      }`
        .toLowerCase()
        .includes(q);
    });
  }, [services, platform, query]);

  const groups = useMemo(() => {
    const map = new Map<string, MarketplaceService[]>();
    for (const service of found) {
      const key = `${service.subcategory}`;
      const list = map.get(key) ?? [];
      list.push(service);
      map.set(key, list);
    }
    return [...map.entries()]
      .sort((a, b) => compareCategories(a[0], b[0]))
      .map(([category, list]) => ({ category, services: sortServices(list, sort) }));
  }, [found, sort]);

  // Open the first category once, so the page is not an empty list of headers.
  useEffect(() => {
    if (!groups.length) return;
    setOpenKeys((current) => (current.size ? current : new Set([groups[0].category])));
  }, [groups]);

  function toggle(category: string) {
    setOpenKeys((current) => {
      const next = new Set(current);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  }

  function buy(service: MarketplaceService) {
    navigate({ to: "/services", search: { service: service.id } });
  }

  const searching = query.trim().length > 0;

  return (
    <div className="space-y-5 animate-float-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-black sm:text-3xl">Services</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Found <span className="font-bold text-foreground">{found.length.toLocaleString()}</span> Services
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpenKeys(new Set(groups.map((group) => group.category)))}
          className="hidden h-10 items-center gap-2 self-start rounded-xl border border-border bg-card px-3 text-sm font-semibold hover:border-primary/40 sm:inline-flex"
        >
          Expand all categories
        </button>
      </div>

      <section className="space-y-2 rounded-2xl border border-border bg-card p-3 sm:p-4" aria-label="Platform selection">
        <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">Platform</h2>
        {isLoading ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-[62px] animate-pulse rounded-xl bg-secondary" />
            ))}
          </div>
        ) : (
          <PlatformGrid
            items={platformItems}
            value={platform}
            onChange={(key) => {
              setPlatform(key);
              setOpenKeys(new Set());
            }}
            totalCount={services.length}
          />
        )}
      </section>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by service name, ID, platform or category"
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
        <label className="inline-flex h-11 items-center gap-2 rounded-xl border border-input bg-card px-3 text-sm">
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
      </div>

      {isLoading ? (
        <div className="grid place-items-center rounded-2xl border border-border bg-card p-12 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : groups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-12 text-center">
          <p className="text-sm font-semibold">No service matches this view.</p>
          <p className="mt-1 text-sm text-muted-foreground">Try another platform, or clear the search.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {groups.map((group) => {
            const expanded = searching || openKeys.has(group.category);
            return (
              <section key={group.category} className="overflow-hidden rounded-2xl border border-border bg-card">
                <button
                  type="button"
                  onClick={() => toggle(group.category)}
                  aria-expanded={expanded}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-secondary/60"
                >
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${expanded ? "" : "-rotate-90"}`}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 truncate text-sm font-bold">{group.category}</span>
                  <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-muted-foreground tabular-nums">
                    {group.services.length.toLocaleString()}
                  </span>
                </button>

                {expanded && (
                  <div className="border-t border-border">
                    {/* Desktop table */}
                    <div className="hidden overflow-x-auto md:block">
                      <table className="w-full min-w-[760px] text-sm">
                        <thead className="bg-secondary/60 text-[10px] uppercase tracking-wider text-muted-foreground">
                          <tr>
                            <th className="px-3 py-2 text-left">ID</th>
                            <th className="px-3 py-2 text-left">Service</th>
                            <th className="px-3 py-2 text-right">Amount</th>
                            <th className="px-3 py-2 text-right">Minimum</th>
                            <th className="px-3 py-2 text-right">Maximum</th>
                            <th className="px-3 py-2 text-right">Average</th>
                            <th className="px-3 py-2 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {group.services.map((service) => (
                            <tr key={service.id} className="align-top hover:bg-secondary/30">
                              <td className="px-3 py-3 font-mono text-xs font-bold tabular-nums">{service.supplier_id}</td>
                              <td className="max-w-[26rem] px-3 py-3">
                                <p className="font-semibold leading-snug">{service.display_name}</p>
                                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                                  <span>{service.platform}</span>
                                  <span>·</span>
                                  <span>{service.subcategory}</span>
                                  <span
                                    className={`rounded-full border px-1.5 py-0.5 font-semibold ${
                                      service.guarantee_text.toLowerCase() === "no"
                                        ? "border-border text-muted-foreground"
                                        : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300"
                                    }`}
                                  >
                                    {service.guarantee_text.toLowerCase() === "no" ? "No refill" : service.guarantee_text}
                                  </span>
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums">
                                {format(service.price_per_1k_ngn)}
                                <span className="block text-[10px] font-normal text-muted-foreground">per 1,000</span>
                              </td>
                              <td className="px-3 py-3 text-right tabular-nums">{service.min_order.toLocaleString()}</td>
                              <td className="px-3 py-3 text-right tabular-nums">{service.max_order.toLocaleString()}</td>
                              <td className="px-3 py-3 text-right text-xs text-muted-foreground">
                                {service.facts.avgDelivery || service.facts.startTime || "—"}
                              </td>
                              <td className="px-3 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => buy(service)}
                                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-bold text-white hover:bg-primary-hover"
                                >
                                  <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" /> Buy Now
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile cards */}
                    <ul className="divide-y divide-border md:hidden">
                      {group.services.map((service) => (
                        <li key={service.id} className="p-3.5">
                          <div className="flex items-start justify-between gap-2">
                            <span className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-bold">
                              ID {service.supplier_id}
                            </span>
                            <span
                              className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${
                                service.guarantee_text.toLowerCase() === "no"
                                  ? "border-border text-muted-foreground"
                                  : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300"
                              }`}
                            >
                              {service.guarantee_text.toLowerCase() === "no" ? "No refill" : service.guarantee_text}
                            </span>
                          </div>
                          <p className="mt-2 text-sm font-semibold leading-snug">{service.display_name}</p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {service.platform} · {service.subcategory}
                          </p>
                          <dl className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                            <div>
                              <dt className="text-muted-foreground">Price</dt>
                              <dd className="font-bold tabular-nums">{format(service.price_per_1k_ngn)}</dd>
                            </div>
                            <div>
                              <dt className="text-muted-foreground">Min / Max</dt>
                              <dd className="font-semibold tabular-nums">
                                {service.min_order.toLocaleString()} / {service.max_order.toLocaleString()}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-muted-foreground">Average</dt>
                              <dd className="font-semibold">{service.facts.avgDelivery || service.facts.startTime || "—"}</dd>
                            </div>
                          </dl>
                          <button
                            type="button"
                            onClick={() => buy(service)}
                            className="mt-2.5 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-primary text-xs font-bold text-white hover:bg-primary-hover"
                          >
                            <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" /> Buy Now
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
