import {
  fetchUsdNgn,
  isPlausibleChange,
  FX_MAX_DAILY_CHANGE,
  type FxFetchResult,
} from "@/lib/fx-sources";

export type FxApplyResult = {
  ok: boolean;
  applied: boolean;
  rate?: number;
  previous?: number | null;
  source?: string;
  message: string;
};

async function logFx(
  supabaseAdmin: any,
  status: "ok" | "failed",
  reference: string | null,
  payload: any,
  error?: string,
) {
  try {
    await supabaseAdmin.from("webhook_events").insert({
      provider: "fx-rate",
      reference,
      event_type: "daily_rate",
      payload,
      status,
      error: error ?? null,
    });
  } catch (e) {
    console.error("[fx] could not write log row", e);
  }
}

/**
 * Fetch today's dollar -> Naira market rate and save it for every supplier that is
 * priced in US dollars AND has "update rate automatically" switched on.
 *
 * Safety:
 *  - a missing or absurd value never replaces the rate in use (the old rate stays),
 *  - a jump of more than 15% in one step is NOT applied; it is logged so you can check it by hand,
 *  - every run (good or bad) is written to webhook_events (provider "fx-rate").
 */
export async function applyDailyFxRate(
  opts: { client?: any; fetchImpl?: typeof fetch } = {},
): Promise<FxApplyResult> {
  const supabaseAdmin: any =
    opts.client ?? (await import("@/integrations/supabase/client.server")).supabaseAdmin;

  const { data: provs, error: provErr } = await supabaseAdmin
    .from("providers")
    .select("code, fx_rate_to_ngn")
    .eq("fx_auto", true)
    .eq("currency", "USD");
  if (provErr)
    return { ok: false, applied: false, message: `Could not read providers: ${provErr.message}` };
  if (!provs?.length)
    return {
      ok: true,
      applied: false,
      message: "No supplier is set to update its dollar rate automatically.",
    };

  const previous = Number((provs as any[])[0].fx_rate_to_ngn ?? 0) || null;
  const got: FxFetchResult = await fetchUsdNgn(opts.fetchImpl);

  if (!got.ok) {
    await logFx(supabaseAdmin, "failed", null, { previous }, got.error);
    return {
      ok: false,
      applied: false,
      previous,
      message: `Rate not updated (old rate kept): ${got.error}`,
    };
  }

  if (!isPlausibleChange(previous, got.rate)) {
    const msg = `New rate ${got.rate} differs from the current ${previous} by more than ${Math.round(FX_MAX_DAILY_CHANGE * 100)}%. Not applied; check it and set it by hand if it is right.`;
    await logFx(
      supabaseAdmin,
      "failed",
      got.date,
      { previous, proposed: got.rate, source: got.source },
      msg,
    );
    return {
      ok: false,
      applied: false,
      rate: got.rate,
      previous,
      source: got.source,
      message: msg,
    };
  }

  const rate = Number(got.rate.toFixed(4));
  const now = new Date().toISOString();
  const sourceLabel = `${got.source}${got.date ? ` ${got.date}` : ""}`;
  const { error: upErr } = await supabaseAdmin
    .from("providers")
    .update({ fx_rate_to_ngn: rate, fx_updated_at: now, fx_source: sourceLabel } as any)
    .eq("fx_auto", true)
    .eq("currency", "USD");
  if (upErr) {
    await logFx(supabaseAdmin, "failed", got.date, { previous, proposed: rate }, upErr.message);
    return {
      ok: false,
      applied: false,
      rate,
      previous,
      message: `Could not save the rate: ${upErr.message}`,
    };
  }
  // Keep the older single-rate setting in step (used by a few older reports)
  await supabaseAdmin
    .from("app_settings")
    .update({ fx_rate_ngn_per_usd: rate, fx_rate_updated_at: now } as any)
    .eq("id", 1);

  await logFx(supabaseAdmin, "ok", got.date, {
    previous,
    rate,
    source: got.source,
    providers: (provs as any[]).map((p) => p.code),
  });
  return {
    ok: true,
    applied: true,
    rate,
    previous,
    source: sourceLabel,
    message: `Dollar rate set to ₦${rate} (${sourceLabel}).`,
  };
}
