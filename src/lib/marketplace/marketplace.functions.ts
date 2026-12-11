import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { costInNgn, pricingFromRow, sellingPricePer1k, type ProviderPricing } from "@/lib/pricing";
import { categoryLabel, detectSubcategory, displayPlatform, isTestRecord } from "./taxonomy";
import { buildServiceFacts, cleanServiceName, type ServiceFacts } from "./service-details";

export type MarketplaceService = {
  id: string;
  supplier_id: string;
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
  service_type: string | null;
  facts: ServiceFacts;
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
        .select("id, platform, category, display_name, description, provider, provider_service_id, is_active, price_override_per_1k, refill_status, avg_time")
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

    const ps: any[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await db
        .from("provider_services")
        .select("provider, service_id, name, category, service_type, cost_per_1k, min_order, max_order, refill, refill_days, cancellable, start_time, delivery_time, delivery_speed, retention, drop_info, availability")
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
      if (!spec) continue;
      if (spec.availability === "unavailable") continue;
      if (isTestRecord(spec.category ?? p.category, p.display_name ?? spec.name)) continue;

      const serviceType = spec.service_type ? String(spec.service_type) : "Default";
      if (serviceType !== "Default") continue;

      const cfg = pricing.get(String(p.provider)) ?? pricingFromRow(null, fallbackMarkup);
      const cost = Number(spec.cost_per_1k);
      if (!Number.isFinite(cost)) continue;
      const computed = sellingPricePer1k(cost, cfg);
      const override = p.price_override_per_1k != null ? Number(p.price_override_per_1k) : null;
      const price = override != null && Number.isFinite(override) && override >= 0 ? override : computed;
      if (!Number.isFinite(price) || price <= 0) continue;

      const platform = displayPlatform(p.platform, spec.category ?? p.category, spec.name ?? p.display_name);
      const categoryText = spec.category ?? p.category ?? null;
      const subcategory = detectSubcategory(platform, categoryText, spec.name ?? p.display_name);
      const displayName = cleanServiceName(String(p.display_name || spec.name || `Service ${spec.service_id}`));
      const facts = buildServiceFacts({
        name: String(spec.name ?? displayName),
        category: categoryText,
        platform,
        refill: Boolean(spec.refill),
        refillDays: spec.refill_days != null ? Number(spec.refill_days) : null,
        avgTime: spec.delivery_time ?? p.avg_time ?? null,
      });

      services.push({
        id: p.id,
        supplier_id: String(spec.service_id),
        platform,
        subcategory: categoryLabel(platform, subcategory, displayName),
        category: categoryText,
        display_name: displayName,
        description: p.description ?? null,
        price_per_1k_ngn: Math.round(price * 10000) / 10000,
        min_order: Math.max(1, Number(spec.min_order ?? 1)),
        max_order: Math.max(1, Number(spec.max_order ?? 100000)),
        refill: Boolean(spec.refill),
        refill_days: spec.refill_days != null ? Number(spec.refill_days) : null,
        cancellable: Boolean(spec.cancellable),
        service_type: serviceType,
        facts,
        mapping_ok: true,
      });
    }

    return { settlementCurrency: "NGN", services, updatedAt: new Date().toISOString() };
  });

export function ngnCostOf(costPer1k: number, cfg: ProviderPricing): number {
  return costInNgn(costPer1k, cfg);
}
