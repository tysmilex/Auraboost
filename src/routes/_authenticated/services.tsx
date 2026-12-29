import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { RefreshCw, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { fetchMyWallet, walletQueryKey } from "@/lib/wallet-client";
import { useCurrency } from "@/components/CurrencyProvider";
import { CategorySelect, PlatformGrid, type PlatformItem } from "@/components/marketplace/Navigator";
import { ServiceBrowser } from "@/components/marketplace/ServiceBrowser";
import { OrderPanel } from "@/components/marketplace/OrderPanel";
import { getMarketplaceCatalogue, type MarketplaceService } from "@/lib/marketplace/marketplace.functions";
import { getMyDashboard } from "@/lib/customer-orders.functions";
import { ALL_CATEGORIES, ALL_PLATFORMS, PLATFORMS, compareCategories } from "@/lib/marketplace/taxonomy";

export const Route = createFileRoute("/_authenticated/services")({
  head: () => ({ meta: [{ title: "New order | AuraBoost" }] }),
  validateSearch: (search: Record<string, unknown>): { service?: string } =>
    typeof search.service === "string" ? { service: search.service } : {},
  component: NewOrderPage,
});

function NewOrderPage() {
  const { user } = Route.useRouteContext();
  const search = Route.useSearch();
  const { format } = useCurrency();
  const qc = useQueryClient();
  const listFn = useServerFn(getMarketplaceCatalogue);
  const dashboardFn = useServerFn(getMyDashboard);
  const panelRef = useRef<HTMLDivElement>(null);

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

  const { data: stats } = useQuery({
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
  const appliedPreselect = useRef<string | null>(null);

  const platformItems = useMemo<PlatformItem[]>(() => {
    const counts = new Map<string, number>();
    for (const service of services) counts.set(service.platform, (counts.get(service.platform) ?? 0) + 1);
    const ordered = PLATFORMS.filter((def) => counts.has(def.key)).map((def) => ({
      key: def.key,
      icon: def.icon,
      count: counts.get(def.key) ?? 0,
    }));
    // Any platform value we did not plan for still appears, never hidden.
    for (const [key, count] of counts) {
      if (!ordered.some((item) => item.key === key)) ordered.push({ key, icon: key, count });
    }
    return ordered;
  }, [services]);

  // Categories of the chosen platform; with "All", every category is listed.
  const categoryItems = useMemo(() => {
    const counts = new Map<string, number>();
    for (const service of services) {
      if (platform !== ALL_PLATFORMS && service.platform !== platform) continue;
      counts.set(service.subcategory, (counts.get(service.subcategory) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => compareCategories(a[0], b[0]))
      .map(([key, count]) => ({ key, count }));
  }, [services, platform]);

  function changePlatform(key: string) {
    setPlatform(key);
    setSubcategory(ALL_CATEGORIES);
    setSelectedId("");
  }

  // A Buy button on the Services page opens this page with the service chosen.
  useEffect(() => {
    const wanted = search.service;
    if (!wanted || !services.length) return;
    if (appliedPreselect.current === wanted) return;
    const match = services.find((service) => service.id === wanted);
    if (!match) return;
    appliedPreselect.current = wanted;
    setPlatform(match.platform);
    setSubcategory(match.subcategory);
    setSelectedId(match.id);
  }, [services, search.service]);

  // Never keep a service selected that the current view cannot show.
  useEffect(() => {
    if (!selectedId) return;
    const current = services.find((service) => service.id === selectedId);
    if (!current) {
      setSelectedId("");
      return;
    }
    if (platform !== ALL_PLATFORMS && current.platform !== platform) setSelectedId("");
    if (subcategory !== ALL_CATEGORIES && current.subcategory !== subcategory) setSelectedId("");
  }, [platform, subcategory, services, selectedId]);

  const selected = services.find((service) => service.id === selectedId) ?? null;
  const counts = useMemo(() => {
    const platforms = new Set(services.map((service) => service.platform));
    return { services: services.length, platforms: platforms.size };
  }, [services]);

  // No forced scroll: the order panel sits in normal flow and has a
  // "Change service" control, so a tap never moves the page under the thumb.
  function choose(id: string) {
    setSelectedId(id);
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

  return (
    <div className="space-y-5 animate-float-up">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary-dark">AuraBoost marketplace</p>
          <h1 className="mt-1 text-2xl font-black sm:text-3xl">New order</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Choose a platform, narrow it by the supplier's category, then pick a service. Every service shows its exact
            ID, price, limits, guarantee and stated delivery facts before you pay.
          </p>
        </div>
        <dl className="flex shrink-0 gap-2">
          <div className="rounded-xl border border-border bg-card px-3 py-2">
            <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Total orders</dt>
            <dd className="text-sm font-bold tabular-nums">{(stats?.totalOrders ?? 0).toLocaleString()}</dd>
          </div>
          <div className="rounded-xl border border-border bg-card px-3 py-2">
            <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Platforms</dt>
            <dd className="text-sm font-bold tabular-nums">{counts.platforms}</dd>
          </div>
          <div className="rounded-xl border border-border bg-card px-3 py-2">
            <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Wallet</dt>
            <dd className="text-sm font-bold tabular-nums">
              {walletLoading ? "Loading…" : walletError ? "Unavailable" : walletReady ? format(Number(wallet?.balance ?? 0)) : "—"}
            </dd>
          </div>
        </dl>
      </header>

      {isError ? (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          <p className="font-bold">The service catalogue could not load.</p>
          <p className="mt-1">{error?.message ?? "This is a connection or server problem, not an empty catalogue."}</p>
          <button type="button" onClick={() => refetch()} className="btn-secondary mt-3 h-11 px-4 text-sm">
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Retry
          </button>
        </div>
      ) : (
        <>
          <section className="space-y-3 rounded-2xl border border-border bg-card p-3 sm:p-4" aria-label="Platform selection">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">Choose a platform</h2>
              <span className="text-[11px] text-muted-foreground">Step 1 of 4</span>
            </div>
            {isLoading ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                {Array.from({ length: 6 }).map((_, index) => (
                  <div key={index} className="h-[62px] animate-pulse rounded-xl border border-border bg-secondary" />
                ))}
              </div>
            ) : (
              <PlatformGrid items={platformItems} value={platform} onChange={changePlatform} totalCount={services.length} />
            )}
          </section>

          {categoryItems.length > 0 && (
            <section className="space-y-2" aria-label="Category selection">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  Choose a category
                </h2>
                <span className="text-[11px] text-muted-foreground">Step 2 of 4</span>
              </div>
              <CategorySelect
                items={categoryItems}
                value={subcategory}
                onChange={setSubcategory}
                platformLabel={platform === ALL_PLATFORMS ? "all" : platform}
              />
            </section>
          )}

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_390px]">
            <div className="min-w-0 space-y-3">
              {isLoading ? (
                <div className="space-y-2">
                  {Array.from({ length: 6 }).map((_, index) => (
                    <div key={index} className="h-[70px] animate-pulse rounded-xl border border-border bg-card" />
                  ))}
                </div>
              ) : services.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-14 text-center">
                  <ShoppingBag className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
                  <p className="mt-3 text-sm font-semibold">No services are ready to order yet.</p>
                  <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                    The catalogue is being prepared. Services appear here as soon as they are published and mapped to a
                    supplier service ID.
                  </p>
                </div>
              ) : (
                <ServiceBrowser
                  services={services}
                  platform={platform}
                  subcategory={subcategory}
                  selectedId={selectedId}
                  onSelect={choose}
                  favouriteIds={favouriteIds}
                  onToggleFavourite={toggleFavourite}
                />
              )}
            </div>

            <div ref={panelRef} className="min-w-0 scroll-mt-20">
              {selected ? (
                <OrderPanel
                  service={selected}
                  balance={walletReady ? Number(wallet?.balance ?? 0) : 0}
                  balanceReady={walletReady}
                  balanceError={walletError}
                  favourite={favouriteIds.has(selected.id)}
                  onToggleFavourite={() => toggleFavourite(selected.id)}
                  onChangeService={() => setSelectedId("")}
                />
              ) : (
                <aside className="rounded-2xl border border-dashed border-border bg-card p-6 text-center lg:sticky lg:top-24">
                  <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-primary-light">
                    <ShoppingBag className="h-6 w-6 text-primary" aria-hidden="true" />
                  </span>
                  <p className="mt-3 text-sm font-semibold">Select a service</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    Its full facts, conditions, limits and order form will appear here.
                  </p>
                  <ol className="mt-4 space-y-1.5 text-left text-[12px] text-muted-foreground">
                    <li>1. Choose a platform.</li>
                    <li>2. Choose a supplier category.</li>
                    <li>3. Pick a service and check its details.</li>
                    <li>4. Enter the link and quantity, then place the order.</li>
                  </ol>
                  <p className="mt-3 text-[11px] text-muted-foreground">Step 4 of 4</p>
                </aside>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
