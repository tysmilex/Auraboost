// Server-only: keep the display currency rates (USD based) up to date.
//
// Rules:
//  - a rate set by an administrator is never overwritten,
//  - a jump bigger than FX_MAX_DAILY_CHANGE is held back and reported,
//  - a failed fetch leaves the stored rates in place, so prices keep working,
//  - every run is written to webhook_events so the history is visible.

import { FX_MAX_DAILY_CHANGE, fetchUsdDisplayRates, isPlausibleChange } from "./fx-sources";

export type DisplayRateResult = {
  ok: boolean;
  applied: number;
  held: string[];
  skipped: string[];
  rates: Record<string, number>;
  message: string;
};

export async function refreshDisplayRates(opts: { client?: any } = {}): Promise<DisplayRateResult> {
  const db: any =
    opts.client ?? (await import("@/integrations/supabase/client.server")).supabaseAdmin;

  const { data: settings } = await db
    .from("app_settings")
    .select("fx_auto_display")
    .eq("id", 1)
    .maybeSingle();
  if (settings && settings.fx_auto_display === false) {
    return {
      ok: true,
      applied: 0,
      held: [],
      skipped: [],
      rates: {},
      message: "Automatic rate updates are switched off.",
    };
  }

  const got = await fetchUsdDisplayRates();
  if (!got.ok) {
    await db.from("webhook_events").insert({
      provider: "fx-rate",
      event_type: "display_rates",
      payload: {},
      status: "failed",
      error: got.error,
    });
    return {
      ok: false,
      applied: 0,
      held: [],
      skipped: [],
      rates: {},
      message: `Rates not updated, the stored rates are still in use. ${got.error}`,
    };
  }

  const { data: existing } = await db.from("fx_rates").select("currency, rate_per_usd, is_manual");
  const current = new Map<string, { rate: number; manual: boolean }>(
    (existing ?? []).map((row: any) => [
      String(row.currency).toUpperCase(),
      { rate: Number(row.rate_per_usd), manual: Boolean(row.is_manual) },
    ]),
  );

  const applied: Record<string, number> = {};
  const held: string[] = [];
  const skipped: string[] = [];
  const now = new Date().toISOString();
  const sourceLabel = `${got.source}${got.date ? ` ${got.date}` : ""}`;

  for (const [code, raw] of Object.entries(got.rates)) {
    const previous = current.get(code);
    if (previous?.manual) {
      skipped.push(code);
      continue;
    }
    const rate = Number(raw.toFixed(6));
    if (previous && !isPlausibleChange(previous.rate, rate)) {
      held.push(
        `${code}: ${rate} differs from the stored ${previous.rate} by more than ${Math.round(
          FX_MAX_DAILY_CHANGE * 100,
        )}%`,
      );
      continue;
    }
    const { error } = await db
      .from("fx_rates")
      .upsert(
        { currency: code, rate_per_usd: rate, source: sourceLabel, is_manual: false, updated_at: now },
        { onConflict: "currency" },
      );
    if (error) {
      held.push(`${code}: ${error.message}`);
      continue;
    }
    applied[code] = rate;
  }

  await db.from("webhook_events").insert({
    provider: "fx-rate",
    event_type: "display_rates",
    payload: { applied, held, skipped, source: sourceLabel },
    status: Object.keys(applied).length ? "ok" : "failed",
    error: held.length ? held.join(" | ") : null,
  });

  const parts = [`${Object.keys(applied).length} rate(s) updated from ${sourceLabel}.`];
  if (held.length) parts.push(`Held back: ${held.join("; ")}.`);
  if (skipped.length) parts.push(`Manual rates kept: ${skipped.join(", ")}.`);

  return {
    ok: true,
    applied: Object.keys(applied).length,
    held,
    skipped,
    rates: applied,
    message: parts.join(" "),
  };
}
