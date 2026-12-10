import { createServerFn } from "@tanstack/react-start";
import { pricingFromRow, sellingPricePer1k, type ProviderPricing } from "@/lib/pricing";
import { displayPlatform } from "@/lib/marketplace/taxonomy";

export type PublicService = {
  id: string;
  platform: string;
  name: string;
  category: string | null;
  /** Customer price for 1,000 units, in NGN. */
  pricePerThousand: number;
  minQuantity: number;
  maxQuantity: number;
};

export type PublicPlatform = {
  platform: string;
  serviceCount: number;
  lowestPricePerThousand: number;
};

export type PublicCatalog = {
  platforms: PublicPlatform[];
  featured: PublicService[];
  totalServices: number;
  totalPlatforms: number;
};

const EMPTY: PublicCatalog = { platforms: [], featured: [], totalServices: 0, totalPlatforms: 0 };
const PAGE = 1000;

/**
 * Everything shown on the public "Our services" section comes from the live
 * catalogue (products.is_active = true), priced with the same rule the order
 * form uses. If the catalogue is empty the UI shows an honest empty state
 * instead of made-up services or prices. No supplier name, id or cost is
 * returned.
 */
export const getPublicCatalog = createServerFn({ method: "GET" }).handler(async (): Promise<PublicCatalog> => {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;

    const products: any[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await db
        .from("products")
        .select("id, platform, category, display_name, provider, provider_service_id, price_override_per_1k")
        .eq("is_active", true)
        .order("display_name")
        .range(from, from + PAGE - 1);
      if (error || !data?.length) break;
      products.push(...data);
      if (data.length < PAGE) break;
    }
    if (products.length === 0) return EMPTY;

    const specs: any[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await db
        .from("provider_services")
        .select("provider, service_id, cost_per_1k, min_order, max_order, availability")
        .range(from, from + PAGE - 1);
      if (error || !data?.length) break;
      specs.push(...data);
      if (data.length < PAGE) break;
    }
    const specByKey = new Map<string, any>();
    for (const row of specs) specByKey.set(`${row.provider}::${row.service_id}`, row);

    const { data: settings } = await db.from("app_settings").select("markup_percent").eq("id", 1).maybeSingle();
    const fallbackMarkup = Number(settings?.markup_percent ?? 0.2);
    const { data: providerRows } = await db
      .from("providers")
      .select("code, markup_percent, markup_percent_high, markup_threshold_ngn, currency, fx_rate_to_ngn");
    const pricing = new Map<string, ProviderPricing>();
    for (const row of providerRows ?? []) pricing.set(String(row.code), pricingFromRow(row, fallbackMarkup));

    const services: PublicService[] = [];
    for (const p of products) {
      const spec = specByKey.get(`${p.provider}::${p.provider_service_id}`);
      if (!spec || spec.availability === "unavailable") continue;
      const cost = Number(spec.cost_per_1k);
      if (!Number.isFinite(cost)) continue;
      const cfg = pricing.get(String(p.provider)) ?? pricingFromRow(null, fallbackMarkup);
      const override = p.price_override_per_1k != null ? Number(p.price_override_per_1k) : null;
      const price =
        override != null && Number.isFinite(override) && override >= 0 ? override : sellingPricePer1k(cost, cfg);
      const pricePerThousand = Math.round(price * 100) / 100;
      if (!Number.isFinite(pricePerThousand) || pricePerThousand <= 0) continue;
      services.push({
        id: String(p.id),
        platform: displayPlatform(p.platform),
        name: String(p.display_name ?? "Service"),
        category: p.category ? String(p.category) : null,
        pricePerThousand,
        minQuantity: Math.max(1, Number(spec.min_order ?? 1)),
        maxQuantity: Math.max(1, Number(spec.max_order ?? 0)),
      });
    }
    if (services.length === 0) return EMPTY;

    const byPlatform = new Map<string, PublicPlatform>();
    for (const s of services) {
      const existing = byPlatform.get(s.platform);
      if (!existing) {
        byPlatform.set(s.platform, {
          platform: s.platform,
          serviceCount: 1,
          lowestPricePerThousand: s.pricePerThousand,
        });
      } else {
        existing.serviceCount += 1;
        existing.lowestPricePerThousand = Math.min(existing.lowestPricePerThousand, s.pricePerThousand);
      }
    }

    const platforms = [...byPlatform.values()].sort((a, b) => b.serviceCount - a.serviceCount);

    // A small, varied selection: the cheapest entry per platform, capped at 8.
    const featured: PublicService[] = [];
    const cheapest = [...services].sort((a, b) => a.pricePerThousand - b.pricePerThousand);
    for (const p of platforms) {
      // A useful example price beats a near-free one on the marketing page.
      const pick =
        cheapest.find((s) => s.platform === p.platform && s.pricePerThousand >= 1) ??
        cheapest.find((s) => s.platform === p.platform);
      if (pick) featured.push(pick);
      if (featured.length === 8) break;
    }

    return {
      platforms,
      featured,
      totalServices: services.length,
      totalPlatforms: platforms.length,
    };
  } catch {
    // Never break the marketing page because the catalog read failed.
    return EMPTY;
  }
});
