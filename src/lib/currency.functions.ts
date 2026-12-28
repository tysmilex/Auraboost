import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  SUPPORTED_CURRENCIES,
  isCurrencyCode,
  type CurrencyCode,
  type RoundingMode,
} from "./currency";

type Ctx = { supabase: any; userId: string };

async function assertAdmin(ctx: Ctx) {
  const { data } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (!data) throw new Error("Admin only");
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // These tables are new, so the generated types do not know them yet.
  return supabaseAdmin as any;
}

export type CurrencyConfig = {
  base: "USD";
  /** Currency the stored catalogue prices are in, and what an order is settled in. */
  settlementCurrency: CurrencyCode;
  rates: Partial<Record<CurrencyCode, number>>;
  available: CurrencyCode[];
  rounding: RoundingMode;
  autoUpdate: boolean;
  lastUpdated: string | null;
  sources: Record<string, { source: string | null; updatedAt: string | null; manual: boolean }>;
  problem: string | null;
};

const ROUNDING_MODES: RoundingMode[] = ["nearest_cent", "nearest_whole", "round_up_cent"];

/**
 * Read the rates the website may use. This is safe for anonymous visitors: it
 * returns only numbers, never credentials or provider data.
 */
export async function loadCurrencyConfig(db?: any): Promise<CurrencyConfig> {
  const client = db ?? (await admin());
  const problem: string[] = [];

  const rates: Partial<Record<CurrencyCode, number>> = {};
  const sources: CurrencyConfig["sources"] = {};
  let lastUpdated: string | null = null;

  try {
    const { data, error } = await client.from("fx_rates").select("*");
    if (error) problem.push(error.message);
    for (const row of data ?? []) {
      const code = String(row.currency ?? "").toUpperCase();
      const value = Number(row.rate_per_usd);
      if (!isCurrencyCode(code) || !Number.isFinite(value) || value <= 0) continue;
      rates[code] = value;
      sources[code] = {
        source: row.source ?? null,
        updatedAt: row.updated_at ?? null,
        manual: Boolean(row.is_manual),
      };
      if (!lastUpdated || String(row.updated_at) > lastUpdated) lastUpdated = row.updated_at ?? lastUpdated;
    }
  } catch (e: any) {
    problem.push(String(e?.message ?? e));
  }

  let rounding: RoundingMode = "nearest_cent";
  let autoUpdate = false;
  try {
    const { data } = await client
      .from("app_settings")
      .select("price_rounding, fx_auto_display")
      .eq("id", 1)
      .maybeSingle();
    if (data?.price_rounding && ROUNDING_MODES.includes(data.price_rounding)) rounding = data.price_rounding;
    autoUpdate = Boolean(data?.fx_auto_display);
  } catch {
    /* settings are optional; the defaults above stay in force */
  }

  const available = SUPPORTED_CURRENCIES.filter((c) => c === "USD" || (rates[c] ?? 0) > 0);
  return {
    base: "USD",
    settlementCurrency: "NGN",
    rates,
    available,
    rounding,
    autoUpdate,
    lastUpdated,
    sources,
    problem: problem.length ? problem.join(" | ") : null,
  };
}

/** Public: the rates the website uses to display prices. */
export const getCurrencyConfig = createServerFn({ method: "GET" }).handler(async () => {
  return loadCurrencyConfig();
});

/** Admin: every rate with its status, plus the settings form values. */
export const adminListCurrencySettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const config = await loadCurrencyConfig(await admin());
    return {
      ...config,
      supported: SUPPORTED_CURRENCIES,
      roundingModes: ROUNDING_MODES,
    };
  });

/**
 * Admin: fetch fresh rates from the public rate source.
 * A rate that jumps by more than the allowed step is held back and reported,
 * so a broken feed can never re-price the catalogue silently.
 */
export const adminRefreshCurrencyRates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    // NGN is owned by the AbokiRate / Aboki Forex monitor (selling rate + ₦5).
    const { runManualExchangeRateRefresh } = await import("./fx-monitor.server");
    const monitor = await runManualExchangeRateRefresh();
    // Display currencies other than NGN (GBP, EUR) keep using the open daily dataset.
    const { refreshDisplayRates } = await import("./fx-display.server");
    const display = await refreshDisplayRates();
    const result = {
      ok: monitor.ok || (monitor.rate != null && monitor.selection.reason === "ok"),
      applied: monitor.applied ? 1 : 0,
      held: monitor.selection.apply ? display.held : [monitor.message],
      skipped: display.skipped,
      rates: monitor.rate != null ? { NGN: monitor.rate } : {},
      message: [monitor.message, display.message].filter(Boolean).join(" "),
    };
    await (await admin()).from("admin_audit_log").insert({
      admin_id: context.userId,
      action: "fx_rates_refresh",
      entity_type: "fx_rates",
      details: { rates: result.rates, held: result.held, skipped: result.skipped, message: result.message },
    });
    return result;
  });

/** Admin: set one rate by hand (this stops automatic updates for that currency). */
export const adminSetCurrencyRate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { currency: string; rate: number | null }) => {
    const currency = String(input?.currency ?? "").toUpperCase();
    if (!isCurrencyCode(currency)) throw new Error("Choose USD, NGN or EUR.");
    const rate = input?.rate == null ? null : Number(input.rate);
    if (currency === "USD") throw new Error("USD is the base currency and always has a rate of 1.");
    if (rate != null && (!Number.isFinite(rate) || rate <= 0)) throw new Error("Enter a rate above zero.");
    return { currency, rate };
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    if (data.rate == null) {
      await db.from("fx_rates").delete().eq("currency", data.currency);
      await db.from("admin_audit_log").insert({
        admin_id: context.userId,
        action: "fx_rate_cleared",
        entity_type: "fx_rates",
        entity_id: data.currency,
      });
      return { ok: true, currency: data.currency, rate: null };
    }
    const { error } = await db
      .from("fx_rates")
      .upsert(
        {
          currency: data.currency,
          rate_per_usd: data.rate,
          source: "set by an administrator",
          is_manual: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "currency" },
      );
    if (error) throw new Error(error.message);
    await db.from("admin_audit_log").insert({
      admin_id: context.userId,
      action: "fx_rate_set",
      entity_type: "fx_rates",
      entity_id: data.currency,
      details: { rate: data.rate },
    });
    return { ok: true, currency: data.currency, rate: data.rate };
  });

/** Admin: rounding rule and the automatic-update switch. */
export const adminUpdateCurrencySettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { rounding?: string; autoUpdate?: boolean }) => {
    const rounding = input?.rounding;
    if (rounding != null && !ROUNDING_MODES.includes(rounding as RoundingMode)) {
      throw new Error("Choose a valid rounding rule.");
    }
    return input;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const patch: Record<string, any> = {};
    if (data.rounding) patch.price_rounding = data.rounding;
    if (typeof data.autoUpdate === "boolean") patch.fx_auto_display = data.autoUpdate;
    if (Object.keys(patch).length === 0) throw new Error("Nothing to update");
    const { error } = await db.from("app_settings").upsert({ id: 1, ...patch }, { onConflict: "id" });
    if (error) throw new Error(error.message);
    await db.from("admin_audit_log").insert({
      admin_id: context.userId,
      action: "fx_settings_update",
      entity_type: "app_settings",
      entity_id: "1",
      details: patch,
    });
    return { ok: true };
  });
