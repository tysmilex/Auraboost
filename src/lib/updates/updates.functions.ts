import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Provider-driven catalogue updates.
 *
 * Entries are written automatically by the database trigger on
 * provider_services (see migration 20261220120000). This server function only
 * returns the customer-safe fields: the raw supplier cost in `details` is never
 * sent to the browser.
 */

export type CatalogUpdateKind = "new_service" | "price_change" | "service_update" | "removed";

export type CatalogUpdate = {
  id: number;
  kind: CatalogUpdateKind;
  service_id: string | null;
  service_name: string;
  platform: string | null;
  category: string | null;
  summary: string;
  created_at: string;
};

export const UPDATE_KIND_LABELS: Record<CatalogUpdateKind, string> = {
  new_service: "New service",
  price_change: "Price change",
  service_update: "Service update",
  removed: "Removed",
};

export const listCatalogUpdates = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: { platform?: string; kind?: string; days?: number } | undefined) => {
      const platform = d?.platform && d.platform !== "all" ? String(d.platform) : null;
      const kind =
        d?.kind && d.kind !== "all" && ["new_service", "price_change", "service_update", "removed"].includes(d.kind)
          ? String(d.kind)
          : null;
      const days = d?.days && Number.isFinite(Number(d.days)) ? Math.max(1, Math.min(365, Number(d.days))) : null;
      return { platform, kind, days };
    },
  )
  .handler(async ({ data, context }) => {
    void context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;

    let query = db
      .from("catalog_updates")
      .select("id, kind, service_id, service_name, platform, category, summary, created_at")
      .eq("visible", true)
      .order("created_at", { ascending: false })
      .limit(150);

    if (data.platform) query = query.eq("platform", data.platform);
    if (data.kind) query = query.eq("kind", data.kind);
    if (data.days) {
      const since = new Date(Date.now() - data.days * 86_400_000).toISOString();
      query = query.gte("created_at", since);
    }

    const { data: rows, error } = await query;
    if (error) {
      const message = String(error.message ?? "");
      if (/relation .* does not exist|schema cache|could not find the table/i.test(message)) {
        throw new Error("The updates feed is not available yet. The catalogue updates table has not been applied to this database.");
      }
      throw new Error(message || "Could not load catalogue updates.");
    }

    const updates = (rows ?? []) as CatalogUpdate[];
    const platforms = [...new Set(updates.map((row) => row.platform).filter(Boolean))].sort((a, b) =>
      String(a).localeCompare(String(b), "en"),
    ) as string[];

    return { updates, platforms };
  });
