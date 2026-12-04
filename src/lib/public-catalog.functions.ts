import { createServerFn } from "@tanstack/react-start";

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

/**
 * Everything shown on the public "Our services" section comes from the live
 * catalog (services.is_active = true). If the catalog is empty the UI shows an
 * honest empty state instead of made-up services or prices.
 */
export const getPublicCatalog = createServerFn({ method: "GET" }).handler(async (): Promise<PublicCatalog> => {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("services")
      .select("id, platform, name, category, price_per_unit, min_quantity, max_quantity")
      .eq("is_active", true)
      .order("platform", { ascending: true })
      .order("price_per_unit", { ascending: true })
      .limit(1000);

    if (error || !data) return EMPTY;

    const services: PublicService[] = data
      .map((row: any) => ({
        id: String(row.id),
        platform: String(row.platform ?? "Other"),
        name: String(row.name ?? "Service"),
        category: row.category ? String(row.category) : null,
        pricePerThousand: Math.round(Number(row.price_per_unit ?? 0) * 1000 * 100) / 100,
        minQuantity: Number(row.min_quantity ?? 1),
        maxQuantity: Number(row.max_quantity ?? 0),
      }))
      .filter((s) => s.pricePerThousand > 0);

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
        existing.lowestPricePerThousand = Math.min(
          existing.lowestPricePerThousand,
          s.pricePerThousand,
        );
      }
    }

    const platforms = [...byPlatform.values()].sort((a, b) => b.serviceCount - a.serviceCount);

    // A small, varied selection: the cheapest entry per platform, capped at 8.
    const featured: PublicService[] = [];
    for (const p of platforms) {
      const pick = services.find((s) => s.platform === p.platform);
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
