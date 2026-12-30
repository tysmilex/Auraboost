import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowUpDown,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Heart,
  RefreshCw,
  Search,
  ShoppingBag,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { fetchMyWallet, walletQueryKey } from "@/lib/wallet-client";
import { useCurrency } from "@/components/CurrencyProvider";
import { BrandMark } from "@/components/site/Brand";
import { OrderPanel } from "@/components/marketplace/OrderPanel";
import { PlatformIcons } from "@/components/marketplace/OrderPickers";
import { getMarketplaceCatalogue, type MarketplaceService } from "@/lib/marketplace/marketplace.functions";
import { getMyDashboard } from "@/lib/customer-orders.functions";
import { ALL_CATEGORIES, ALL_PLATFORMS, PLATFORMS, compareCategories } from "@/lib/marketplace/taxonomy";

export const Route = createFileRoute("/_authenticated/services")({
  head: () => ({ meta: [{ title: "New order | AuraBoost" }] }),
  validateSearch: (search: Record<string, unknown>): { service?: string } =>
    typeof search.service === "string" ? { service: search.service } : {},
  component: NewOrderPage,
});

const PLATFORM_ORDER = new Map(PLATFORMS.map((def, index) => [def.key, index]));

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

function hasGuarantee(service: MarketplaceService): boolean {
  return service.guarantee_text.toLowerCase() !== "no";
}

/** Sort a copy of the list, keeping the original catalogue order for ties. */
function sortServices(list: MarketplaceService[], sort: SortKey): MarketplaceService[] {
  if (sort === "default") return list;
  const copy = [...list];
  if (sort === "price_asc") copy.sort((a, b) => a.price_per_1k_ngn - b.price_per_1k_ngn);
  if (sort === "price_desc") copy.sort((a, b) => b.price_per_1k_ngn - a.price_per_1k_ngn);
  if (sort === "fastest") copy.sort((a, b) => speedOrder(b) - speedOrder(a));
  return copy;
}

/** First category in platform order, then in the existing category order. */
function firstCategoryFor(list: MarketplaceService[], platformKey: string): string | undefined {
  const rankOf = (service: MarketplaceService) =>
    platformKey === ALL_PLATFORMS
      ? (PLATFORM_ORDER.get(service.platform) ?? PLATFORMS.length)
      : 0;
  const categories = [...new Set(list.map((service) => service.subcategory))];
  return categories.sort((a, b) => {
    const rankA = Math.min(...list.filter((service) => service.subcategory === a).map(rankOf));
    const rankB = Math.min(...list.filter((service) => service.subcategory === b).map(rankOf));
    return rankA - rankB || compareCategories(a, b);
  })[0];
}

function NoticeBar() {
  return (
    <div className="ab-ticker mb-4 flex h-[42px] items-center overflow-hidden rounded-xl border border-[#ffe3d2] bg-[#fff2eb]">
      <span
        className="flex h-full shrink-0 items-center bg-[#ff6a00] pl-3.5 pr-5 text-[11px] font-bold uppercase tracking-[0.5px] text-white"
        style={{ clipPath: "polygon(0 0, 100% 0, calc(100% - 9px) 100%, 0 100%)" }}
      >
        NOTICE
      </span>
      <div className="relative min-w-0 flex-1 overflow-hidden">
        <div className="ab-ticker-track flex w-max items-center whitespace-nowrap">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex items-center" aria-hidden={copy === 1}>
              <span className="px-4 text-[12px] font-semibold text-[#333333] sm:text-[13px]">
                Wallet funding is fast and secure. Add funds and start your order in minutes.
              </span>
              <Link
                to="/wallet"
                className="text-[12px] font-bold text-[#a84200] underline underline-offset-2 sm:text-[13px]"
              >
                Add funds ↗
              </Link>
              <span className="px-5 font-bold text-[#ff6a00]/40">•</span>
              <span className="text-[12px] font-semibold text-[#333333] sm:text-[13px]">
                Every service shows its ID, price, minimum and maximum before you pay.
              </span>
              <Link
                to="/services-catalog"
                className="ml-2 text-[12px] font-bold text-[#a84200] underline underline-offset-2 sm:text-[13px]"
              >
                View services ↗
              </Link>
              <span className="px-5 font-bold text-[#ff6a00]/40">•</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function PromoBanners() {
  return (
    <div className="mb-5 grid grid-cols-2 gap-2 sm:mb-6 sm:gap-4">
      <Link
        to="/services-catalog"
        aria-label="Browse all AuraBoost services"
        className="relative flex aspect-[2.6/1] items-center overflow-hidden rounded-2xl border border-[#e6e9ef] px-3 py-2 text-white sm:aspect-[3.25/1] sm:px-5"
        style={{ background: "#111111" }}
      >
        <span className="relative z-10 min-w-0">
          <span className="hidden text-[11px] font-bold uppercase tracking-[0.12em] text-[#ff6a00] sm:block">
            AuraBoost
          </span>
          <span className="block text-[11px] font-extrabold leading-tight sm:mt-0.5 sm:text-[20px]">
            All services in one place
          </span>
          <span className="mt-1 hidden text-[11px] text-white/75 sm:block">
            Browse IDs, prices and limits ↗
          </span>
        </span>
        <BrandMark className="absolute -bottom-3 -right-2 h-12 w-12 text-[#ff6a00]/40 sm:h-24 sm:w-24" />
      </Link>
      <Link
        to="/wallet"
        aria-label="Add funds to your AuraBoost wallet"
        className="relative flex aspect-[2.6/1] items-center overflow-hidden rounded-2xl border border-[#ff6a00] px-3 py-2 text-[#111111] sm:aspect-[3.25/1] sm:px-5"
        style={{ background: "#ff6a00" }}
      >
        <span className="relative z-10 min-w-0">
          <span className="hidden text-[11px] font-bold uppercase tracking-[0.12em] text-[#111111]/80 sm:block">
            Wallet
          </span>
          <span className="block text-[11px] font-extrabold leading-tight sm:mt-0.5 sm:text-[20px]">
            Add funds in minutes
          </span>
          <span className="mt-1 hidden text-[11px] text-[#111111]/80 sm:block">Fund your account ↗</span>
        </span>
        <Wallet
          className="absolute -bottom-2 -right-2 h-11 w-11 text-white/35 sm:h-20 sm:w-20"
          aria-hidden="true"
        />
      </Link>
    </div>
  );
}

function StatCard({
  icon: Icon,
  value,
  label,
  className = "",
}: {
  icon: typeof ShoppingBag;
  value: string;
  label: string;
  className?: string;
}) {
  return (
    <div className={`flex flex-col items-center gap-2 text-center sm:flex-row sm:gap-3.5 sm:text-left ${className}`}>
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#ff6a00]/20 text-[#ff6a00] sm:h-[46px] sm:w-[46px] sm:border-2 sm:border-[#ff6a00]/40 sm:bg-[#ff6a00]/10">
        <Icon className="h-5 w-5 sm:h-[18px] sm:w-[18px]" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <h3 className="break-words text-[17px] font-bold leading-tight text-white sm:text-[18px] lg:text-[20px]">
          {value}
        </h3>
        <p className="mt-0.5 text-[11px] font-medium text-white/60 sm:text-[12px]">{label}</p>
      </div>
    </div>
  );
}

function NewOrderPage() {
  const { user } = Route.useRouteContext();
  const search = Route.useSearch();
  const { format } = useCurrency();
  const qc = useQueryClient();
  const listFn = useServerFn(getMarketplaceCatalogue);
  const dashboardFn = useServerFn(getMyDashboard);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["marketplace"],
    queryFn: () => listFn({}),
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: true,
  });
  const services = useMemo<MarketplaceService[]>(() => data?.services ?? [], [data?.services]);

  const {
    data: wallet,
    isLoading: walletLoading,
    isError: walletError,
  } = useQuery({
    queryKey: walletQueryKey(user.id),
    queryFn: () => fetchMyWallet(user.id),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
  const walletReady = Boolean(wallet) && !walletLoading && !walletError;

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["dashboardStats", user.id],
    queryFn: () => dashboardFn({}),
    staleTime: 30_000,
  });

  const { data: savedFavourites } = useQuery({
    queryKey: ["favourites", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("marketplace_favourites" as any)
        .select("product_id")
        .eq("user_id", user.id);
      if (error) throw error;
      return (data ?? []) as unknown as Array<{ product_id: string }>;
    },
  });

  const [favouriteIds, setFavouriteIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    setFavouriteIds(new Set((savedFavourites ?? []).map((row) => row.product_id)));
  }, [savedFavourites]);

  const [platform, setPlatform] = useState(ALL_PLATFORMS);
  const [subcategory, setSubcategory] = useState(ALL_CATEGORIES);
  const [selectedId, setSelectedId] = useState("");
  const [favouritesOnly, setFavouritesOnly] = useState(false);
  const [sort, setSort] = useState<SortKey>("default");
  const [guaranteeOnly, setGuaranteeOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  const appliedPreselect = useRef<string | null>(null);
  const initialised = useRef(false);
  const searchWrapRef = useRef<HTMLDivElement>(null);

  const platformItems = useMemo(() => {
    const counts = new Map<string, number>();
    for (const service of services) counts.set(service.platform, (counts.get(service.platform) ?? 0) + 1);
    const ordered = PLATFORMS.filter((def) => counts.has(def.key)).map((def) => ({
      key: def.key,
      icon: def.icon,
    }));
    // Any platform value we did not plan for still appears, never hidden.
    for (const key of counts.keys()) {
      if (!ordered.some((item) => item.key === key)) ordered.push({ key, icon: key });
    }
    return ordered;
  }, [services]);

  // Categories of the chosen platform, limited to favourites when that filter is on.
  const categoryItems = useMemo(() => {
    const counts = new Map<string, { count: number; rank: number }>();
    let total = 0;
    for (const service of services) {
      if (platform !== ALL_PLATFORMS && service.platform !== platform) continue;
      if (favouritesOnly && !favouriteIds.has(service.id)) continue;
      if (guaranteeOnly && !hasGuarantee(service)) continue;
      const rank =
        platform === ALL_PLATFORMS
          ? (PLATFORM_ORDER.get(service.platform) ?? PLATFORMS.length)
          : 0;
      const previous = counts.get(service.subcategory);
      counts.set(service.subcategory, {
        count: (previous?.count ?? 0) + 1,
        rank: previous ? Math.min(previous.rank, rank) : rank,
      });
      total += 1;
    }
    const rows = [...counts.entries()]
      .sort((a, b) => a[1].rank - b[1].rank || compareCategories(a[0], b[0]))
      .map(([key, value]) => ({ key, label: key, count: value.count }));
    return [{ key: ALL_CATEGORIES, label: "All categories", count: total }, ...rows];
  }, [services, platform, favouritesOnly, favouriteIds, guaranteeOnly]);

  const visibleServices = useMemo(
    () =>
      sortServices(
        services.filter((service) => {
          if (platform !== ALL_PLATFORMS && service.platform !== platform) return false;
          if (subcategory !== ALL_CATEGORIES && service.subcategory !== subcategory) return false;
          if (favouritesOnly && !favouriteIds.has(service.id)) return false;
          if (guaranteeOnly && !hasGuarantee(service)) return false;
          return true;
        }),
        sort,
      ),
    [services, platform, subcategory, favouritesOnly, favouriteIds, guaranteeOnly, sort],
  );

  const selected = services.find((service) => service.id === selectedId) ?? null;

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return sortServices(
      services.filter((service) => {
        if (guaranteeOnly && !hasGuarantee(service)) return false;
        return `${service.supplier_id} ${service.display_name} ${service.platform} ${service.subcategory}`
          .toLowerCase()
          .includes(q);
      }),
      sort,
    ).slice(0, 40);
  }, [services, searchQuery, guaranteeOnly, sort]);

  // A Buy button on the Services page opens this page with the service chosen.
  useEffect(() => {
    const wanted = search.service;
    if (!wanted || !services.length) return;
    if (appliedPreselect.current === wanted) return;
    const match = services.find((service) => service.id === wanted);
    if (!match) return;
    appliedPreselect.current = wanted;
    initialised.current = true;
    setPlatform(match.platform);
    setSubcategory(match.subcategory);
    setSelectedId(match.id);
    setFavouritesOnly(false);
    setGuaranteeOnly(false);
  }, [services, search.service]);

  // First load: open the first category and its first service, like the reference.
  useEffect(() => {
    if (!services.length || initialised.current) return;
    if (search.service && services.some((service) => service.id === search.service)) return;
    initialised.current = true;
    const pool = services.filter((service) => platform === ALL_PLATFORMS || service.platform === platform);
    const firstCategory = firstCategoryFor(pool, platform);
    if (firstCategory) {
      setSubcategory(firstCategory);
      setSelectedId(pool.find((service) => service.subcategory === firstCategory)?.id ?? "");
    } else {
      setSubcategory(ALL_CATEGORIES);
      setSelectedId(pool[0]?.id ?? "");
    }
  }, [services, platform, search.service]);

  // Never keep a service selected that the current view cannot show.
  useEffect(() => {
    if (!services.length) return;
    if (selectedId && visibleServices.some((service) => service.id === selectedId)) return;
    const fallback = visibleServices[0]?.id ?? "";
    if (fallback !== selectedId) setSelectedId(fallback);
  }, [visibleServices, selectedId, services.length]);

  // If a filter hides every service in the chosen category, move to the first category that has services.
  useEffect(() => {
    if (!services.length || subcategory === ALL_CATEGORIES) return;
    if (categoryItems.some((item) => item.key === subcategory)) return;
    const next = categoryItems.find((item) => item.key !== ALL_CATEGORIES)?.key ?? ALL_CATEGORIES;
    setSubcategory(next);
  }, [categoryItems, subcategory, services.length]);

  // Close the search results when the pointer goes elsewhere.
  useEffect(() => {
    if (!searchFocused) return;
    function onDown(event: PointerEvent) {
      if (!searchWrapRef.current?.contains(event.target as Node)) setSearchFocused(false);
    }
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [searchFocused]);

  function changePlatform(key: string) {
    setPlatform(key);
    const pool = services.filter(
      (service) =>
        (key === ALL_PLATFORMS || service.platform === key) &&
        (!favouritesOnly || favouriteIds.has(service.id)) &&
        (!guaranteeOnly || hasGuarantee(service)),
    );
    const firstCategory = firstCategoryFor(pool, key);
    const nextCategory = firstCategory ?? ALL_CATEGORIES;
    setSubcategory(nextCategory);
    const first = pool.find(
      (service) => nextCategory === ALL_CATEGORIES || service.subcategory === nextCategory,
    );
    setSelectedId(first?.id ?? "");
  }

  function changeCategory(key: string) {
    setSubcategory(key);
    const pool = services.filter(
      (service) =>
        (platform === ALL_PLATFORMS || service.platform === platform) &&
        (key === ALL_CATEGORIES || service.subcategory === key) &&
        (!favouritesOnly || favouriteIds.has(service.id)) &&
        (!guaranteeOnly || hasGuarantee(service)),
    );
    setSelectedId(pool[0]?.id ?? "");
  }

  function changeService(id: string) {
    setSelectedId(id);
  }

  function toggleFavouritesOnly() {
    const next = !favouritesOnly;
    setFavouritesOnly(next);
    if (!next) return;
    const pool = services.filter(
      (service) =>
        (platform === ALL_PLATFORMS || service.platform === platform) &&
        favouriteIds.has(service.id) &&
        (!guaranteeOnly || hasGuarantee(service)),
    );
    if (!pool.length) return;
    const current = services.find((service) => service.id === selectedId);
    const currentOk = Boolean(
      current &&
        favouriteIds.has(current.id) &&
        (!guaranteeOnly || hasGuarantee(current)) &&
        (subcategory === ALL_CATEGORIES || current.subcategory === subcategory),
    );
    if (currentOk) return;
    const firstCategory = firstCategoryFor(pool, platform);
    if (firstCategory) {
      setSubcategory(firstCategory);
      setSelectedId(pool.find((service) => service.subcategory === firstCategory)?.id ?? "");
    }
  }

  function pickSearchResult(service: MarketplaceService) {
    setPlatform(service.platform);
    setSubcategory(service.subcategory);
    setSelectedId(service.id);
    setFavouritesOnly(false);
    setGuaranteeOnly(false);
    setSearchQuery("");
    setSearchFocused(false);
  }

  async function recheck() {
    setRechecking(true);
    try {
      await refetch();
    } finally {
      setRechecking(false);
    }
  }

  async function toggleFavourite(id: string) {
    const wasSaved = favouriteIds.has(id);
    const next = new Set(favouriteIds);
    if (wasSaved) next.delete(id);
    else next.add(id);
    setFavouriteIds(next);

    try {
      if (wasSaved) {
        const { error } = await supabase
          .from("marketplace_favourites" as any)
          .delete()
          .eq("user_id", user.id)
          .eq("product_id", id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("marketplace_favourites" as any)
          .insert({ user_id: user.id, product_id: id } as any);
        if (error) throw error;
      }
      qc.invalidateQueries({ queryKey: ["favourites", user.id] });
    } catch (error: any) {
      setFavouriteIds(favouriteIds);
      toast.error(error?.message ?? "Your favourite could not be saved.");
    }
  }

  const totalOrdersText = statsLoading ? "…" : stats ? Number(stats.totalOrders ?? 0).toLocaleString() : "—";
  const completedText = statsLoading ? "…" : stats ? Number(stats.completed ?? 0).toLocaleString() : "—";
  const pendingText = statsLoading ? "…" : stats ? Number(stats.pending ?? 0).toLocaleString() : "—";
  const walletText = walletLoading
    ? "…"
    : walletError
      ? "—"
      : walletReady
        ? format(Number(wallet?.balance ?? 0))
        : "…";

  return (
    <div className="-mx-3 -my-3 min-h-full animate-float-up bg-[#f2f4f7] px-3 py-4 sm:mx-0 sm:my-0 sm:rounded-2xl sm:p-6 lg:p-7">
      <h1 className="mb-2 text-[20px] font-bold leading-tight text-[#111111] sm:text-[26px]">New Order</h1>

      {/* Dashboard summary */}
      <div
        className="mb-4 grid grid-cols-3 gap-3 rounded-[20px] px-4 py-5 shadow-[0_4px_20px_rgba(17,17,17,0.15)] sm:mb-6 sm:gap-5 sm:px-8 sm:py-6 lg:grid-cols-4 lg:gap-6"
        style={{ background: "#111111" }}
      >
        <StatCard icon={ShoppingBag} value={totalOrdersText} label="Total Orders" />
        <StatCard icon={Wallet} value={walletText} label="Wallet Balance" />
        <StatCard icon={CheckCircle2} value={completedText} label="Completed" />
        <StatCard icon={Clock3} value={pendingText} label="Pending" className="hidden lg:flex" />
      </div>

      <NoticeBar />
      <PromoBanners />

      {isError ? (
        <div
          role="alert"
          className="rounded-[20px] border border-red-200 bg-red-50 p-5 text-sm text-red-800"
        >
          <p className="font-bold">The service catalogue could not load.</p>
          <p className="mt-1">
            {error?.message ?? "This is a connection or server problem, not an empty catalogue."}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#ff6a00] px-4 text-sm font-bold text-white hover:bg-[#e85f00]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Retry
          </button>
        </div>
      ) : (
        <div className="w-full max-w-[760px] rounded-none bg-[#fff2eb] px-[14px] py-[18px] sm:rounded-[20px] sm:border sm:border-[#ffe3d2] sm:p-6">
          <div className="-mx-3 sm:mx-0">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-[17px] font-bold leading-tight text-[#111111]">
                {platform === ALL_PLATFORMS ? "Select a platform" : `${platform.toUpperCase()} ORDER`}
              </h2>
              <Link
                to="/wallet"
                className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[#ff6a00] px-5 py-2.5 text-[14px] font-semibold text-white transition-colors hover:bg-[#e85f00]"
              >
                Add funds
              </Link>
            </div>

            {isLoading ? (
              <div className="space-y-3" aria-hidden="true">
                <div className="h-[52px] animate-pulse rounded-xl bg-white/70" />
                <div className="h-[128px] animate-pulse rounded-[14px] bg-white/70" />
                <div className="h-[260px] animate-pulse rounded-[14px] bg-white/70" />
              </div>
            ) : (
              <>
                <div className="relative mb-3" ref={searchWrapRef}>
                  <div className="flex items-center gap-3">
                    <div className="relative min-w-0 flex-1">
                      <Search
                        className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7280]"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(event) => setSearchQuery(event.target.value)}
                        onFocus={() => setSearchFocused(true)}
                        placeholder="Search"
                        aria-label="Search services"
                        autoComplete="off"
                        className="min-h-[52px] w-full rounded-xl border border-[#dfe3ea] bg-[#FFFFFF] pl-11 pr-4 text-base text-[#111111] outline-none placeholder:text-[#6b7280] transition-colors focus:border-[#ff6a00] sm:text-[14px]"
                      />
                    </div>
                    <button
                      type="button"
                      aria-pressed={favouritesOnly}
                      aria-label={favouritesOnly ? "Show all services" : "Show favourites only"}
                      title="Favourites"
                      onClick={toggleFavouritesOnly}
                      className={`grid h-[52px] w-[52px] shrink-0 place-items-center rounded-xl border-2 transition-colors ${
                        favouritesOnly
                          ? "border-[#ff6a00] bg-[#fff2eb]"
                          : "border-[#FFB8C0] bg-[#FFF5F7] hover:border-[#FF6B7A]"
                      }`}
                    >
                      <Heart
                        className={`h-5 w-5 ${
                          favouritesOnly ? "fill-[#ff6a00] text-[#ff6a00]" : "fill-[#FF6B7A] text-[#FF6B7A]"
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  {searchFocused && searchQuery.trim() !== "" && (
                    <div className="absolute left-0 right-[64px] top-full z-30 mt-1 max-h-[320px] overflow-y-auto rounded-xl border border-[#e6e9ef] bg-[#FFFFFF] shadow-[0_12px_32px_rgba(17,17,17,0.16)]">
                      {searchResults.length === 0 ? (
                        <div className="p-4 text-center text-[13px] text-[#6b7280]">Nothing matches that.</div>
                      ) : (
                        searchResults.map((service) => (
                          <button
                            key={service.id}
                            type="button"
                            onClick={() => pickSearchResult(service)}
                            className="block w-full border-b border-[#e6e9ef] px-3.5 py-2.5 text-left last:border-b-0 hover:bg-[#f2f4f7]"
                          >
                            <span className="block break-words text-[13px] font-semibold leading-snug text-[#111111]">
                              {service.supplier_id} - {service.display_name} - {format(service.price_per_1k_ngn)} per
                              1000
                            </span>
                            <span className="mt-0.5 block break-words text-[11px] text-[#6b7280]">
                              {service.subcategory}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {services.length === 0 ? (
                  <div className="rounded-[14px] border border-[#e6e9ef] bg-[#FFFFFF] px-5 py-10 text-center">
                    <ShoppingBag className="mx-auto h-8 w-8 text-[#6b7280]" aria-hidden="true" />
                    <p className="mt-3 text-sm font-semibold text-[#111111]">
                      No services are ready to order yet.
                    </p>
                    <p className="mx-auto mt-1 max-w-md text-[13px] text-[#6b7280]">
                      The catalogue is being prepared. Services appear here as soon as they are published and mapped
                      to a supplier service ID.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Compact sort and guarantee controls, styled for the reference panel. */}
                    <div className="mb-4 flex flex-wrap items-center gap-2">
                      <label className="relative inline-flex h-10 min-w-[150px] flex-1 items-center gap-2 rounded-xl border border-[#e6e9ef] bg-[#FFFFFF] pl-3 pr-7 text-[#111111] sm:flex-none">
                        <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-[#ff6a00]" aria-hidden="true" />
                        <span className="sr-only">Sort services</span>
                        <select
                          value={sort}
                          onChange={(event) => setSort(event.target.value as SortKey)}
                          aria-label="Sort services"
                          className="h-full min-w-0 flex-1 cursor-pointer appearance-none bg-transparent text-[12px] font-semibold text-[#111111] outline-none"
                        >
                          {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
                            <option key={key} value={key}>
                              {SORT_LABELS[key]}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-[#6b7280]"
                          aria-hidden="true"
                        />
                      </label>
                      <button
                        type="button"
                        aria-pressed={guaranteeOnly}
                        onClick={() => setGuaranteeOnly((value) => !value)}
                        className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3 text-[12px] font-semibold transition-colors ${
                          guaranteeOnly
                            ? "border-[#ff6a00] bg-[#fff2eb] text-[#a84200]"
                            : "border-[#e6e9ef] bg-[#FFFFFF] text-[#333333] hover:border-[#ff6a00]"
                        }`}
                      >
                        <span
                          className={`grid h-3.5 w-3.5 shrink-0 place-items-center rounded-[4px] border transition-colors ${
                            guaranteeOnly
                              ? "border-[#ff6a00] bg-[#ff6a00] text-white"
                              : "border-[#6b7280] bg-[#FFFFFF]"
                          }`}
                          aria-hidden="true"
                        >
                          {guaranteeOnly && <Check className="h-2.5 w-2.5" strokeWidth={4} />}
                        </span>
                        With guarantee
                      </button>
                    </div>

                    <PlatformIcons items={platformItems} value={platform} onChange={changePlatform} />

                    <OrderPanel
                      service={selected}
                      services={visibleServices}
                      categories={categoryItems}
                      category={subcategory}
                      onCategoryChange={changeCategory}
                      onServiceChange={changeService}
                      favouriteIds={favouriteIds}
                      onToggleFavourite={toggleFavourite}
                      balance={walletReady ? Number(wallet?.balance ?? 0) : 0}
                      balanceReady={walletReady}
                      balanceError={walletError}
                      rechecking={rechecking}
                      onRecheck={() => void recheck()}
                    />
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
