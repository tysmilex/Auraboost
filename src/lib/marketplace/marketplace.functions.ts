import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { costInNgn, pricingFromRow, sellingPricePer1k, type ProviderPricing } from "@/lib/pricing";
import { detectSubcategory, displayPlatform } from "./taxonomy";

/**
 * The customer catalogue, in one read.
 *
 * Only active products are returned. Provider identity, upstream service ids and
 * wholesale cost are never included. Prices are the same Naira price per 1,000
 * that the database charges in place_product_order, so the screen and the wallet
 * can never disagree.
 */
export type MarketplaceService = {
  id: string;
  platform: string;
  subcategory: string;
  category: string | null;
  display_name: string;
  description: string | null;
  price_per_1k_ngn: number;
  min_order: number;
  max_order: number;
  refill: boolean;
  refill_days: number | null;
  cancellable: boolean;
  start_time: string | null;
  delivery_time: string | null;
  delivery_speed: string | null;
  retention: string | null;
  refill_status: string | null;
  avg_time: string | null;
  mapping_ok: boolean;
};

export type MarketplaceCatalogue = {
  settlementCurrency: "NGN";
  services: MarketplaceService[];
  updatedAt: string;
};

const PAGE = 1000;

export const getMarketplaceCatalogue = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<MarketplaceCatalogue> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;

    const products: any[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await db
        .from("products")
        .select(
          "id, platform, category, display_name, description, provider, provider_service_id, is_active, price_override_per_1k, refill_status, avg_time",
        )
        .eq("is_active", true)
        .order("display_name")
        .range(from, from + PAGE - 1);
      if (error) throw new Error(error.message);
      if (!data?.length) break;
      products.push(...data);
      if (data.length < PAGE) break;
    }
    if (products.length === 0) {
      return { settlementCurrency: "NGN", services: [], updatedAt: new Date().toISOString() };
    }

    // Provider specs and costs, paged so a large catalogue is never cut short.
    const ps: any[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await db
        .from("provider_services")
        .select(
          "provider, service_id, cost_per_1k, min_order, max_order, refill, refill_days, cancellable, start_time, delivery_time, delivery_speed, retention, availability",
        )
        .range(from, from + PAGE - 1);
      if (error) throw new Error(error.message);
      if (!data?.length) break;
      ps.push(...data);
      if (data.length < PAGE) break;
    }
    const specByKey = new Map<string, any>();
    for (const row of ps) specByKey.set(`${row.provider}::${row.service_id}`, row);

    const { data: settings } = await db.from("app_settings").select("markup_percent").eq("id", 1).maybeSingle();
    const fallbackMarkup = Number(settings?.markup_percent ?? 0.2);
    const { data: providerRows } = await db
      .from("providers")
      .select("code, markup_percent, markup_percent_high, markup_threshold_ngn, currency, fx_rate_to_ngn");
    const pricing = new Map<string, ProviderPricing>();
    for (const row of providerRows ?? []) pricing.set(String(row.code), pricingFromRow(row, fallbackMarkup));

    const services: MarketplaceService[] = [];
    for (const p of products) {
      const spec = specByKey.get(`${p.provider}::${p.provider_service_id}`);
      if (!spec) continue; // no mapping: the order could not be sent, so do not offer it
      if (spec.availability === "unavailable") continue;

      const cfg = pricing.get(String(p.provider)) ?? pricingFromRow(null, fallbackMarkup);
      const cost = Number(spec.cost_per_1k);
      if (!Number.isFinite(cost)) continue;
      const computed = sellingPricePer1k(cost, cfg);
      const override = p.price_override_per_1k != null ? Number(p.price_override_per_1k) : null;
      const price = override != null && Number.isFinite(override) && override >= 0 ? override : computed;
      if (!Number.isFinite(price) || price <= 0) continue;

      const platform = displayPlatform(p.platform);
      services.push({
        id: p.id,
        platform,
        subcategory: detectSubcategory(platform, p.category, p.display_name),
        category: p.category ?? null,
        display_name: p.display_name,
        description: p.description ?? null,
        // Kept as a number for display; the wallet is debited by the database.
        price_per_1k_ngn: Math.round(price * 100) / 100,
        min_order: Math.max(1, Number(spec.min_order ?? 1)),
        max_order: Math.max(1, Number(spec.max_order ?? 100000)),
        refill: Boolean(spec.refill),
        refill_days: spec.refill_days != null ? Number(spec.refill_days) : null,
        cancellable: Boolean(spec.cancellable),
        start_time: spec.start_time ?? null,
        delivery_time: spec.delivery_time ?? null,
        delivery_speed: spec.delivery_speed ?? null,
        retention: spec.retention ?? null,
        refill_status: p.refill_status ?? null,
        avg_time: p.avg_time ?? null,
        mapping_ok: true,
      });
    }

    return {
      settlementCurrency: "NGN",
      services,
      updatedAt: new Date().toISOString(),
    };
  });

/** Kept next to the catalogue so a future admin screen can reuse the same maths. */
export function ngnCostOf(costPer1k: number, cfg: ProviderPricing): number {
  return costInNgn(costPer1k, cfg);
}
