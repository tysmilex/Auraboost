import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { n1PriceView } from "./n1.functions";

type Ctx = { supabase: any; userId: string };

async function assertAdmin(ctx: Ctx) {
  const { data } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (!data) throw new Error("Admin only");
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

/**
 * Admin: the whole imported catalogue as CSV, with the price breakdown.
 * This is the on-disk record of the provider catalogue, exported from what was
 * actually imported (not from a second, separate copy).
 */
export const adminN1Export = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { loadN1Provider, n1Markup, n1FxRate } = await import("./n1-sync.server");
    const provider = await loadN1Provider();
    const markup = n1Markup(provider);
    const fx = n1FxRate(provider);
    const db = await admin();

    const rows: any[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db
        .from("provider_services")
        .select("*")
        .eq("provider", "n1panel")
        .order("platform")
        .order("category")
        .order("cost_per_1k")
        .range(from, from + 999);
      if (error) throw new Error(error.message);
      if (!data?.length) break;
      rows.push(...data);
      if (data.length < 1000) break;
    }

    const cell = (value: unknown) => {
      const text = value == null ? "" : String(value);
      return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    const header = [
      "n1_service_id",
      "provider_name",
      "customer_name",
      "platform",
      "category",
      "service_type",
      "provider_price_usd_per_1000",
      "markup_percent",
      "auraboost_price_usd_per_1000",
      "auraboost_price_ngn_per_1000",
      "min_order",
      "max_order",
      "refill",
      "refill_days",
      "cancellation",
      "dripfeed",
      "approved",
      "enabled",
      "published",
      "availability",
    ];
    const lines = [header.join(",")];
    for (const row of rows) {
      const price = n1PriceView(Number(row.cost_per_1k ?? 0), markup, fx);
      lines.push(
        [
          row.service_id,
          row.name,
          row.customer_name,
          row.platform,
          row.category,
          row.service_type,
          Number(row.cost_per_1k ?? 0).toFixed(4),
          String(Math.round(markup * 10000) / 100),
          price.auraUsd.toFixed(4),
          price.auraNgn ? price.auraNgn.toFixed(2) : "",
          row.min_order,
          row.max_order,
          row.refill ? "yes" : "no",
          row.refill_days ?? "",
          row.cancellable ? "yes" : "no",
          row.dripfeed ? "yes" : "no",
          row.approved ? "yes" : "no",
          row.enabled ? "yes" : "no",
          row.is_published ? "yes" : "no",
          row.availability ?? "available",
        ]
          .map(cell)
          .join(","),
      );
    }
    return { count: rows.length, csv: lines.join("\n") };
  });
