import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { validateThresholds } from "./levels";

type Ctx = { supabase: any; userId: string };

async function assertAdmin(ctx: Ctx) {
  const { data } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (!data) throw new Error("Admin only");
}

async function adminDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

async function audit(
  adminId: string,
  action: string,
  entityType: string | null,
  entityId: string | null,
  details: Record<string, any> = {},
) {
  const db = await adminDb();
  await db.from("admin_audit_log").insert({
    admin_id: adminId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    details,
  });
}

async function listAllUsers(db: any) {
  const users: any[] = [];
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(error.message);
    const batch = data?.users ?? [];
    users.push(...batch);
    if (batch.length < 1000) break;
  }
  return users;
}

/**
 * Customer loyalty summary. The backend recalculates eligible spending first,
 * then returns only the caller's own membership, badges and history.
 */
export const getMyLoyalty = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb();
    const { error: recalcError } = await db.rpc("loyalty_recalculate_user", {
      p_user_id: context.userId,
    });
    if (recalcError) throw new Error(recalcError.message);

    const [levelsRes, accountRes, badgesRes, eventsRes, authRes] = await Promise.all([
      db
        .from("loyalty_levels")
        .select("code, name, level_order, min_spend_ngn, color")
        .order("level_order"),
      db.from("customer_loyalty").select("*").eq("user_id", context.userId).maybeSingle(),
      db
        .from("customer_loyalty_badges")
        .select("badge_code, awarded_at, metadata")
        .eq("user_id", context.userId)
        .order("awarded_at", { ascending: false }),
      db
        .from("loyalty_events")
        .select("id, event_type, level_code, badge_code, details, created_at")
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(40),
      db.auth.admin.getUserById(context.userId),
    ]);

    if (levelsRes.error) throw new Error(levelsRes.error.message);
    if (accountRes.error) throw new Error(accountRes.error.message);
    if (badgesRes.error) throw new Error(badgesRes.error.message);
    if (eventsRes.error) throw new Error(eventsRes.error.message);

    const account = accountRes.data ?? {
      user_id: context.userId,
      eligible_spend_ngn: 0,
      current_level_code: "starter",
      highest_level_code: "starter",
      last_upgrade_at: null,
      updated_at: null,
    };

    return {
      levels: levelsRes.data ?? [],
      account,
      badges: badgesRes.data ?? [],
      history: eventsRes.data ?? [],
      memberSince: authRes?.data?.user?.created_at ?? null,
    };
  });

/** Admin: all customers' loyalty state, distribution and recent activity. */
export const adminLoyaltyOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const db = await adminDb();
    const [levelsRes, loyaltyRes, badgesRes, eventsRes, users] = await Promise.all([
      db
        .from("loyalty_levels")
        .select("code, name, level_order, min_spend_ngn, color")
        .order("level_order"),
      db.from("customer_loyalty").select("*"),
      db
        .from("customer_loyalty_badges")
        .select("user_id, badge_code, awarded_at")
        .order("awarded_at", { ascending: false }),
      db
        .from("loyalty_events")
        .select("id, user_id, event_type, level_code, badge_code, details, created_at")
        .order("created_at", { ascending: false })
        .limit(150),
      listAllUsers(db),
    ]);
    if (levelsRes.error) throw new Error(levelsRes.error.message);
    if (loyaltyRes.error) throw new Error(loyaltyRes.error.message);
    if (badgesRes.error) throw new Error(badgesRes.error.message);
    if (eventsRes.error) throw new Error(eventsRes.error.message);

    const levels = levelsRes.data ?? [];
    const emailById = new Map<string, string>(users.map((u: any) => [u.id, u.email ?? u.id]));
    const loyaltyByUser = new Map<string, any>(
      (loyaltyRes.data ?? []).map((row: any) => [row.user_id, row]),
    );
    const badgesByUser = new Map<string, any[]>();
    for (const badge of badgesRes.data ?? []) {
      const list = badgesByUser.get(badge.user_id) ?? [];
      list.push(badge);
      badgesByUser.set(badge.user_id, list);
    }

    const customers = users
      .map((user: any) => {
        const loyalty = loyaltyByUser.get(user.id);
        return {
          userId: user.id,
          email: user.email ?? user.id,
          memberSince: user.created_at,
          eligibleSpendNgn: Number(loyalty?.eligible_spend_ngn ?? 0),
          currentLevel: loyalty?.current_level_code ?? "starter",
          highestLevel: loyalty?.highest_level_code ?? "starter",
          lastUpgradeAt: loyalty?.last_upgrade_at ?? null,
          updatedAt: loyalty?.updated_at ?? null,
          badges: (badgesByUser.get(user.id) ?? []).map((b: any) => ({
            code: b.badge_code,
            awardedAt: b.awarded_at,
          })),
        };
      })
      .sort((a, b) => b.eligibleSpendNgn - a.eligibleSpendNgn);

    const distribution: Record<string, number> = {};
    for (const level of levels) distribution[level.code] = 0;
    for (const customer of customers)
      distribution[customer.currentLevel] = (distribution[customer.currentLevel] ?? 0) + 1;

    const recentEvents = (eventsRes.data ?? []).map((event: any) => ({
      ...event,
      email: event.user_id ? (emailById.get(event.user_id) ?? event.user_id) : null,
    }));

    return {
      levels,
      customers,
      distribution,
      recentEvents,
      totals: {
        customers: customers.length,
        totalEligibleSpendNgn: customers.reduce((sum, c) => sum + c.eligibleSpendNgn, 0),
        totalBadges: customers.reduce((sum, c) => sum + c.badges.length, 0),
      },
    };
  });

/** Admin: update spending thresholds, then recalculate every membership. */
export const adminUpdateLoyaltyLevels = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { levels: Array<{ code: string; min_spend_ngn: number }> }) => {
    if (!Array.isArray(input?.levels)) throw new Error("Levels are required.");
    return input;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await adminDb();
    const { data: current, error } = await db
      .from("loyalty_levels")
      .select("code, level_order, min_spend_ngn")
      .order("level_order");
    if (error) throw new Error(error.message);
    const check = validateThresholds(current ?? [], data.levels);
    if (!check.ok) throw new Error(check.error);

    const before = Object.fromEntries(
      (current ?? []).map((row: any) => [row.code, Number(row.min_spend_ngn)]),
    );
    for (const level of check.levels) {
      const { error: updateError } = await db
        .from("loyalty_levels")
        .update({ min_spend_ngn: level.min_spend_ngn, updated_at: new Date().toISOString() })
        .eq("code", level.code);
      if (updateError) throw new Error(updateError.message);
    }

    const { data: recalculated, error: recalcError } = await db.rpc("loyalty_recalculate_all");
    if (recalcError) throw new Error(recalcError.message);

    await audit(context.userId, "loyalty_thresholds_updated", "loyalty_levels", null, {
      before,
      after: Object.fromEntries(check.levels.map((l) => [l.code, l.min_spend_ngn])),
      recalculated,
    });
    return { ok: true, recalculated: Number(recalculated ?? 0), levels: check.levels };
  });

/** Admin: force a full loyalty recalculation (also runs automatically per order). */
export const adminRecalculateLoyalty = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const db = await adminDb();
    const { data, error } = await db.rpc("loyalty_recalculate_all");
    if (error) throw new Error(error.message);
    await audit(context.userId, "loyalty_recalculated", "customer_loyalty", null, {
      users: Number(data ?? 0),
    });
    return { ok: true, recalculated: Number(data ?? 0) };
  });
