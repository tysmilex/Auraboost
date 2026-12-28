import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertAdmin(ctx: { supabase: any; userId: string }) {
  const { data, error } = await ctx.supabase.rpc("has_role", {
    _user_id: ctx.userId,
    _role: "admin",
  });
  if (error || !data) throw new Error("Admin only");
}

async function adminDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

/** Admin: live exchange-rate monitor data for the dashboard section. */
export const getExchangeRateMonitor = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { getExchangeRateMonitorSnapshot } = await import("./fx-monitor.server");
    return getExchangeRateMonitorSnapshot();
  });

/** Admin: manual refresh of both approved sources, applied once. */
export const refreshExchangeRateNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { runManualExchangeRateRefresh } = await import("./fx-monitor.server");
    const result = await runManualExchangeRateRefresh();
    const db = await adminDb();
    await db.from("admin_audit_log").insert({
      admin_id: context.userId,
      action: "exchange_rate_refresh",
      entity_type: "fx_rates",
      entity_id: "USD/NGN",
      details: {
        ok: result.ok,
        applied: result.applied,
        rate: result.rate,
        previous: result.previous,
        source: result.source,
        message: result.message,
      } as any,
    });
    return result;
  });

/** Admin: pause or resume automatic exchange-rate updates temporarily. */
export const setExchangeRateAutoUpdates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { enabled: boolean }) => {
    if (typeof input?.enabled !== "boolean") throw new Error("Choose on or off.");
    return { enabled: input.enabled };
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await adminDb();
    const { error } = await db
      .from("app_settings")
      .update({ fx_auto_display: data.enabled, updated_at: new Date().toISOString() })
      .eq("id", 1);
    if (error) throw new Error(error.message);
    await db.from("admin_audit_log").insert({
      admin_id: context.userId,
      action: data.enabled ? "exchange_rate_auto_on" : "exchange_rate_auto_off",
      entity_type: "app_settings",
      entity_id: "fx_auto_display",
      details: { enabled: data.enabled },
    });
    const { setMonitorAutoInMemory, triggerFxMonitorNow } = await import("./fx-monitor.server");
    setMonitorAutoInMemory(data.enabled);
    if (data.enabled) triggerFxMonitorNow();
    return { ok: true, enabled: data.enabled };
  });
