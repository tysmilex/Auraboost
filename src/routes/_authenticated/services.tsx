import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ShoppingBag } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCurrency } from "@/components/CurrencyProvider";
import { CategoryBar, PlatformGrid, type PlatformItem } from "@/components/marketplace/Navigator";
import { ServiceBrowser } from "@/components/marketplace/ServiceBrowser";
import { OrderPanel } from "@/components/marketplace/OrderPanel";
import { getMarketplaceCatalogue, type MarketplaceService } from "@/lib/marketplace/marketplace.functions";
import { PLATFORMS } from "@/lib/marketplace/taxonomy";

export const Route = createFileRoute("/_authenticated/services")({
  head: () => ({ meta: [{ title: "New Order | AuraBoost" }] }),
  component: NewOrderPage,
});

const ALL_PLATFORMS = "All Services";
const ALL_CATEGORIES = "All";

function NewOrderPage() {
  const { user } = Route.useRouteContext();
  const { format } = useCurrency();
  const listFn = useServerFn(getMarketplaceCatalogue);
  const panelRef = useRef<HTMLDivElement>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["marketplace"],
    queryFn: () => listFn({}),
    staleTime: 60_000,
  });
  const services = useMemo<MarketplaceService[]>(() => data?.services ?? [], [data?.services]);

  const { data: wallet } = useQuery({
    queryKey: ["wallet", user.id],
    queryFn: async () => {
      const { data } = await supabase.from("wallets").select("balance").eq("user_id", user.id).maybeSingle();
      return { balance: Number(data?.balance ?? 0) };
    },
  });

  const [platform, setPlatform] = useState(ALL_PLATFORMS);
  const [subcategory, setSubcategory] = useState(ALL_CATEGORIES);
  const [selectedId, setSelectedId] = useState("");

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

  const categoryItems = useMemo(() => {
    if (platform === ALL_PLATFORMS) return [];
    const counts = new Map<string, number>();
    for (const service of services) {
      if (service.platform !== platform) continue;
      counts.set(service.subcategory, (counts.get(service.subcategory) ?? 0) + 1);
    }
    const def = PLATFORMS.find((item) => item.key === platform);
    const order = def?.subcategories ?? [];
    return [...counts.entries()]
      .sort((a, b) => {
        const ai = order.indexOf(a[0]);
        const bi = order.indexOf(b[0]);
        return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi);
      })
      .map(([key, count]) => ({ key, count }));
  }, [services, platform]);

  // A platform change starts at that platform's full list.
  useEffect(() => {
    setSubcategory(ALL_CATEGORIES);
  }, [platform]);

  // Never keep a service selected that the current view cannot show.
  useEffect(() => {
    if (!selectedId) return;
    const current = services.find((service) => service.id === selectedId);
    if (!current) {
      setSelectedId("");
      return;
    }
    if (platform !== ALL_PLATFORMS && current.platform !== platform) setSelectedId("");
  }, [platform, services, selectedId]);

  const selected = services.find((service) => service.id === selectedId) ?? null;
  const counts = useMemo(() => {
    const platforms = new Set(services.map((service) => service.platform));
    return { services: services.length, platforms: platforms.size };
  }, [services]);

  function choose(id: string) {
    setSelectedId(id);
    if (typeof window !== "undefined" && window.innerWidth < 1280) {
      window.setTimeout(() => panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    }
  }

  return (
    <div className="space-y-5 animate-float-up">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary-dark">AuraBoost marketplace</p>
          <h1 className="mt-1 text-2xl font-black sm:text-3xl">New Order</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Choose a platform, then a category. Pick the service that fits, enter your link and quantity, and place the
            order. Prices show in your selected currency.
          </p>
        </div>
        <dl className="flex shrink-0 gap-2">
          <div className="rounded-xl border border-border bg-card px-3 py-2">
            <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Services</dt>
            <dd className="text-sm font-bold tabular-nums">{counts.services.toLocaleString()}</dd>
          </div>
          <div className="rounded-xl border border-border bg-card px-3 py-2">
            <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Platforms</dt>
            <dd className="text-sm font-bold tabular-nums">{counts.platforms}</dd>
          </div>
          <div className="rounded-xl border border-border bg-card px-3 py-2">
            <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Wallet</dt>
            <dd className="text-sm font-bold tabular-nums">{format(wallet?.balance ?? 0)}</dd>
          </div>
        </dl>
      </header>

      <section className="space-y-3 rounded-2xl border border-border bg-card p-3 sm:p-4" aria-label="Platform selection">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">Choose a platform</h2>
          <span className="hidden text-[11px] text-muted-foreground sm:inline">Step 1 of 3</span>
        </div>
        {isLoading ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-[62px] animate-pulse rounded-xl border border-border bg-secondary" />
            ))}
          </div>
        ) : (
          <PlatformGrid items={platformItems} value={platform} onChange={setPlatform} totalCount={services.length} />
        )}
      </section>

      {platform !== ALL_PLATFORMS && categoryItems.length > 0 && (
        <section className="space-y-2" aria-label="Category selection">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
              {platform} categories
            </h2>
            <span className="hidden text-[11px] text-muted-foreground sm:inline">Step 2 of 3</span>
          </div>
          <CategoryBar items={categoryItems} value={subcategory} onChange={setSubcategory} platformLabel={platform} />
        </section>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_370px]">
        <div className="min-w-0 space-y-3">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
              {platform === ALL_PLATFORMS ? "All services" : `${platform} services`}
            </h2>
            <span className="hidden text-[11px] text-muted-foreground sm:inline">Step 3 of 3</span>
          </div>

          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="h-[70px] animate-pulse rounded-xl border border-border bg-card" />
              ))}
            </div>
          ) : services.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-14 text-center">
              <ShoppingBag className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold">No services are live yet.</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                The catalogue is being prepared. Services appear here as soon as they are published from the admin panel.
              </p>
            </div>
          ) : (
            <ServiceBrowser
              services={services}
              platform={platform}
              subcategory={subcategory}
              selectedId={selectedId}
              onSelect={choose}
            />
          )}
        </div>

        <div ref={panelRef} className="min-w-0 scroll-mt-20">
          {selected ? (
            <OrderPanel service={selected} balance={wallet?.balance ?? 0} />
          ) : (
            <aside className="rounded-2xl border border-dashed border-border bg-card p-6 text-center lg:sticky lg:top-24">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-primary-light">
                <ShoppingBag className="h-6 w-6 text-primary" aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-semibold">Select a service</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Its full description, limits, delivery time and order form will appear here.
              </p>
              <ul className="mt-4 space-y-1.5 text-left text-[12px] text-muted-foreground">
                <li>1. Choose a platform.</li>
                <li>2. Choose a category.</li>
                <li>3. Pick a service, then place your order.</li>
              </ul>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
