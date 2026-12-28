import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Ctx = { supabase: any; userId: string };

async function assertAdmin(ctx: Ctx) {
  const { data } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (!data) throw new Error("Admin only");
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // The generated Database types lag behind new provider columns/tables; this
  // module owns those tables, so it works through an untyped handle.
  return supabaseAdmin as any;
}

async function audit(ctx: Ctx, action: string, entityId: string | null, details: Record<string, any> = {}) {
  const db = await admin();
  await db.from("admin_audit_log").insert({
    admin_id: ctx.userId,
    action,
    entity_type: "provider",
    entity_id: entityId,
    details,
  });
}

function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return base || "provider";
}

/** Admin: every provider with its non-secret status. API keys are never returned. */
export const listProviders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { data, error } = await db.from("providers").select("*").order("created_at");
    if (error) throw new Error(error.message);

    const [{ data: creds }, { data: services }, { data: products }] = await Promise.all([
      db.from("provider_credentials").select("provider_id"),
      db.from("provider_services").select("provider"),
      db.from("products").select("provider"),
    ]);
    const withKey = new Set((creds ?? []).map((c: any) => c.provider_id));
    const serviceCount: Record<string, number> = {};
    for (const row of services ?? []) serviceCount[row.provider] = (serviceCount[row.provider] ?? 0) + 1;
    const productCount: Record<string, number> = {};
    for (const row of products ?? []) productCount[row.provider] = (productCount[row.provider] ?? 0) + 1;

    return (data ?? []).map((p: any) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      api_url: p.api_url,
      notes: p.notes,
      is_active: p.is_active,
      currency: p.currency,
      balance: p.balance,
      balance_currency: p.balance_currency,
      balance_updated_at: p.balance_updated_at,
      low_balance_threshold: p.low_balance_threshold,
      last_error: p.last_error,
      last_error_at: p.last_error_at,
      last_tested_at: p.last_tested_at,
      last_test_ok: p.last_test_ok,
      last_test_message: p.last_test_message,
      services_synced_at: p.services_synced_at,
      has_api_key: withKey.has(p.id),
      service_count: serviceCount[p.code] ?? 0,
      product_count: productCount[p.code] ?? 0,
      created_at: p.created_at,
    }));
  });

/**
 * Admin: add a provider. The connection is tested first and the row is only
 * written when the provider genuinely answers, so the UI never shows a
 * "connected" provider that was never contacted.
 */
export const createProvider = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { name: string; apiUrl: string; apiKey: string; notes?: string; currency?: string }) => {
    const name = String(input?.name ?? "").trim();
    const apiUrl = String(input?.apiUrl ?? "").trim();
    const apiKey = String(input?.apiKey ?? "").trim();
    if (name.length < 2) throw new Error("Enter the provider's name.");
    if (name.length > 80) throw new Error("Keep the provider name under 80 characters.");
    if (!apiUrl) throw new Error("Enter the provider's API URL.");
    if (apiKey.length < 6) throw new Error("Enter the API key the provider gave you.");
    if (String(input?.notes ?? "").length > 500) throw new Error("Keep the note under 500 characters.");
    return { name, apiUrl, apiKey, notes: String(input?.notes ?? "").trim() || null, currency: input?.currency };
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { probeProvider, validateProviderUrl, recordProbe } = await import("./provider.server");

    const apiUrl = validateProviderUrl(data.apiUrl);
    const probe = await probeProvider({ name: data.name, apiUrl, apiKey: data.apiKey });
    if (!probe.ok) {
      throw new Error(`Connection failed, so the provider was not saved. ${probe.message}`);
    }

    // Unique, human-readable code.
    let code = slugify(data.name);
    for (let i = 2; i < 50; i++) {
      const { data: clash } = await db.from("providers").select("id").eq("code", code).maybeSingle();
      if (!clash) break;
      code = `${slugify(data.name)}-${i}`;
    }

    const { data: inserted, error } = await db
      .from("providers")
      .insert({
        code,
        name: data.name,
        api_url: apiUrl,
        api_key_env: null,
        is_active: true,
        notes: data.notes,
        currency: (data.currency || probe.currency || "NGN").toUpperCase(),
        balance: probe.balance ?? null,
        balance_currency: probe.currency ?? null,
        balance_updated_at: probe.balance != null ? new Date().toISOString() : null,
        // Start with the low-balance alert off. Admins can raise it on the provider card.
        low_balance_threshold: 0,
      })
      .select("id, code")
      .single();
    if (error) throw new Error(error.message);

    const { error: credError } = await db
      .from("provider_credentials")
      .insert({ provider_id: inserted.id, api_key: data.apiKey });
    if (credError) {
      await db.from("providers").delete().eq("id", inserted.id);
      throw new Error(`Could not store the API key: ${credError.message}`);
    }

    await recordProbe(inserted.id, probe);
    await audit(context, "provider_created", inserted.id, { name: data.name, api_url: apiUrl, code });
    return { ok: true, id: inserted.id, code: inserted.code, probe };
  });

/** Admin: re-test an existing provider's stored credentials. */
export const testProviderConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { probeProvider, recordProbe } = await import("./provider.server");
    const { data: provider, error } = await db.from("providers").select("*").eq("id", data.id).maybeSingle();
    if (error || !provider) throw new Error("Provider not found");

    const { data: cred } = await db
      .from("provider_credentials")
      .select("api_key")
      .eq("provider_id", provider.id)
      .maybeSingle();
    const apiKey = String(cred?.api_key ?? "").trim();
    if (!apiKey) {
      return { ok: false, status: "not_configured" as const, message: "No API key is saved for this provider. Save a key first." };
    }

    const probe = await probeProvider({ name: provider.name, apiUrl: provider.api_url, apiKey });
    await recordProbe(provider.id, probe);
    await audit(context, "provider_tested", provider.id, { ok: probe.ok, message: probe.message.slice(0, 200) });
    return probe;
  });

/** Admin: edit non-secret provider settings. */
export const updateProvider = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      id: string;
      patch: Partial<{ is_active: boolean; api_url: string; low_balance_threshold: number; name: string; notes: string | null }>;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const patch: Record<string, any> = {};
    if (typeof data.patch.is_active === "boolean") patch.is_active = data.patch.is_active;
    if (typeof data.patch.name === "string" && data.patch.name.trim()) patch.name = data.patch.name.trim().slice(0, 80);
    if (typeof data.patch.notes === "string" || data.patch.notes === null) patch.notes = data.patch.notes;
    if (data.patch.api_url) {
      const { validateProviderUrl } = await import("./provider.server");
      patch.api_url = validateProviderUrl(data.patch.api_url);
    }
    if (typeof data.patch.low_balance_threshold === "number" && Number.isFinite(data.patch.low_balance_threshold)) {
      patch.low_balance_threshold = Math.max(0, data.patch.low_balance_threshold);
    }
    if (Object.keys(patch).length === 0) throw new Error("Nothing to update");
    const { error } = await db.from("providers").update(patch as any).eq("id", data.id);
    if (error) throw new Error(error.message);
    await audit(context, "provider_updated", data.id, patch);
    return { ok: true };
  });

/** Admin: replace the stored API key, after verifying it works. */
export const updateProviderKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; apiKey: string }) => {
    if (String(input?.apiKey ?? "").trim().length < 6) throw new Error("Enter the new API key.");
    return input;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { probeProvider, recordProbe } = await import("./provider.server");
    const { data: provider } = await db.from("providers").select("*").eq("id", data.id).maybeSingle();
    if (!provider) throw new Error("Provider not found");

    const probe = await probeProvider({ name: provider.name, apiUrl: provider.api_url, apiKey: data.apiKey.trim() });
    if (!probe.ok) throw new Error(`The new key did not work, so it was not saved. ${probe.message}`);

    const { error } = await db
      .from("provider_credentials")
      .upsert({ provider_id: provider.id, api_key: data.apiKey.trim(), updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    await recordProbe(provider.id, probe);
    await audit(context, "provider_key_rotated", provider.id);
    return probe;
  });

/** Admin: remove a provider together with its imported, unpublished services. */
export const deleteProvider = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { data: provider } = await db.from("providers").select("*").eq("id", data.id).maybeSingle();
    if (!provider) throw new Error("Provider not found");

    const { count: published } = await db
      .from("provider_services")
      .select("id", { count: "exact", head: true })
      .eq("provider", provider.code)
      .eq("is_published", true);
    if ((published ?? 0) > 0) {
      throw new Error(
        `Unpublish this provider's ${published} live service(s) before removing it, so customers never see services without a provider.`,
      );
    }

    await db.from("provider_services").delete().eq("provider", provider.code);
    await db.from("provider_credentials").delete().eq("provider_id", provider.id);
    const { error } = await db.from("providers").delete().eq("id", provider.id);
    if (error) throw new Error(error.message);
    await audit(context, "provider_deleted", provider.id, { code: provider.code, name: provider.name });
    return { ok: true };
  });

/** Admin: fetch the live balance and cache it. */
export const refreshProviderBalance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { code: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { callProvider } = await import("./provider.server");
    const res = await callProvider(data.code, { action: "balance" });
    const balance = Number(res?.balance ?? 0);
    const currency = String(res?.currency ?? "").toUpperCase();
    await db
      .from("providers")
      .update({
        balance,
        balance_currency: currency || null,
        balance_updated_at: new Date().toISOString(),
        last_error: null,
        last_error_at: null,
      })
      .eq("code", data.code);
    return { balance, currency };
  });

/**
 * Admin: fetch every active provider's live balance right now and save it.
 * The supplier API is always called; no cached value is returned as current.
 * Each provider gets one extra attempt inside this call, and the admin pages keep
 * polling, so a failed request is retried automatically.
 */
export const getLiveProviderBalances = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { callProviderRaw, loadProvider } = await import("./provider.server");
    const { data: rows, error } = await db
      .from("providers")
      .select("code")
      .eq("is_active", true)
      .order("created_at");
    if (error) throw new Error(error.message);

    const providers = await Promise.all(
      (rows ?? []).map(async (row: any) => {
        let lastError: unknown = null;
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const prov = await loadProvider(row.code);
            const res = await callProviderRaw(prov, { action: "balance" });
            const balance = Number(res?.balance);
            if (!Number.isFinite(balance)) throw new Error("The provider did not return a valid balance.");
            const currency = String(res?.currency ?? prov.currency ?? "").toUpperCase() || null;
            const now = new Date().toISOString();
            const { error: saveError } = await db
              .from("providers")
              .update({
                balance,
                balance_currency: currency,
                balance_updated_at: now,
                last_error: null,
                last_error_at: null,
              })
              .eq("code", row.code);
            if (saveError) throw new Error(saveError.message);
            return { code: row.code, balance, currency, balance_updated_at: now, error: null as string | null };
          } catch (e: any) {
            lastError = e;
            if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 250));
          }
        }
        return {
          code: row.code,
          balance: null,
          currency: null,
          balance_updated_at: null,
          error: String((lastError as any)?.message ?? lastError),
        };
      }),
    );
    return { providers, fetched_at: new Date().toISOString() };
  });

/**
 * Admin: fetch the provider's full service list into `provider_services`.
 * Nothing is published to customers here — services arrive with is_published=false.
 */
export const syncProviderServices = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { code: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { callProvider, detectPlatform } = await import("./provider.server");
    const services = await callProvider(data.code, { action: "services" });
    if (!Array.isArray(services)) {
      throw new Error("The provider did not return a service list. Check that the API key has catalogue access.");
    }

    const rows = services
      .map((s: any) => {
        const service_id = String(s.service ?? s.id ?? "").trim();
        const name = String(s.name ?? "").trim() || `Service ${service_id}`;
        const category = String(s.category ?? "").trim();
        return {
          provider: data.code,
          service_id,
          name,
          category: category || null,
          platform: detectPlatform(category, name),
          service_type: s.type ? String(s.type) : null,
          description: s.description ? String(s.description).slice(0, 2000) : null,
          cost_per_1k: Number(s.rate ?? 0),
          min_order: Math.max(1, Number(s.min ?? 1)),
          max_order: Math.max(1, Number(s.max ?? 100000)),
          refill: Boolean(s.refill),
          cancellable: Boolean(s.cancel),
          dripfeed: Boolean(s.dripfeed),
          raw: s,
          last_synced_at: new Date().toISOString(),
        };
      })
      .filter((r) => r.service_id);
    if (rows.length === 0) throw new Error("The provider returned an empty service list.");

    // Keep the publish decision when a service already exists.
    const { data: existing } = await db
      .from("provider_services")
      .select("service_id, is_published")
      .eq("provider", data.code);
    const published = new Set(
      (existing ?? []).filter((r: any) => r.is_published).map((r: any) => String(r.service_id)),
    );
    const payload = rows.map((r) => ({ ...r, is_published: published.has(r.service_id) }));

    let upserted = 0;
    for (let i = 0; i < payload.length; i += 500) {
      const chunk = payload.slice(i, i + 500);
      const { error } = await db
        .from("provider_services")
        .upsert(chunk as any, { onConflict: "provider,service_id" });
      if (error) throw new Error(error.message);
      upserted += chunk.length;
    }

    const seen = new Set(payload.map((r) => r.service_id));
    const stale = (existing ?? []).map((r: any) => String(r.service_id)).filter((id: string) => !seen.has(id));
    if (stale.length) {
      await db
        .from("products")
        .update({ is_active: false, disabled_reason: `${data.code} removed this service upstream` })
        .eq("provider", data.code)
        .in("provider_service_id", stale);
      await db.from("provider_services").delete().eq("provider", data.code).in("service_id", stale);
    }

    await db.from("providers").update({ services_synced_at: new Date().toISOString() }).eq("code", data.code);
    await audit(context, "provider_services_sync", data.code, {
      upstream: services.length,
      upserted,
      removed: stale.length,
    });
    return { upstream: services.length, upserted, removed: stale.length };
  });

/** Admin: browse imported services (search + paginate). */
export const listProviderServicesFor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { code: string; search?: string; limit?: number; offset?: number }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    let q = db
      .from("provider_services")
      .select("*", { count: "exact" })
      .eq("provider", data.code)
      .order("platform")
      .order("name");
    if (data.search) q = q.ilike("name", `%${data.search}%`);
    q = q.range(data.offset ?? 0, (data.offset ?? 0) + (data.limit ?? 100) - 1);
    const { data: rows, count, error } = await q;
    if (error) throw new Error(error.message);
    return { rows: rows ?? [], count: count ?? 0 };
  });

/**
 * Admin: publish or unpublish an imported service for customers.
 * Publishing creates (or re-activates) the customer-facing product row.
 */
export const setProviderServicePublished = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { ids: string[]; publish: boolean }) => {
    if (!Array.isArray(input?.ids) || input.ids.length === 0) throw new Error("Select at least one service.");
    return input;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { data: services, error } = await db.from("provider_services").select("*").in("id", data.ids);
    if (error) throw new Error(error.message);
    if (!services?.length) throw new Error("Services not found");

    const { data: existing } = await db
      .from("products")
      .select("id, provider, provider_service_id")
      .in(
        "provider_service_id",
        services.map((s: any) => String(s.service_id)),
      );
    const productKey = (provider: string, serviceId: string) => `${provider}::${serviceId}`;
    const existingMap = new Map<string, string>(
      (existing ?? []).map((p: any) => [productKey(p.provider, String(p.provider_service_id)), p.id]),
    );

    let changed = 0;
    for (const s of services) {
      const key = productKey(s.provider, String(s.service_id));
      const productId = existingMap.get(key);
      if (data.publish) {
        if (productId) {
          await db.from("products").update({ is_active: true, disabled_reason: null }).eq("id", productId);
        } else {
          const { error: insertError } = await db.from("products").insert({
            provider: s.provider,
            provider_service_id: String(s.service_id),
            platform: s.platform ?? "Other",
            category: s.category,
            display_name: s.name,
            description: s.description,
            is_active: true,
            sort_order: 0,
          });
          if (insertError) throw new Error(insertError.message);
        }
      } else if (productId) {
        await db.from("products").update({ is_active: false }).eq("id", productId);
      }
      await db.from("provider_services").update({ is_published: data.publish }).eq("id", s.id);
      changed += 1;
    }

    await audit(context, data.publish ? "provider_services_published" : "provider_services_unpublished", null, {
      count: changed,
    });
    return { changed };
  });

/** Admin: publish selected imported services (kept for the import dialog). */
export const importProviderServicesAsProducts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { code: string; serviceIds: string[]; activate?: boolean }) => {
    if (!Array.isArray(input?.serviceIds) || input.serviceIds.length === 0) throw new Error("serviceIds required");
    return input;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { data: services, error } = await db
      .from("provider_services")
      .select("id")
      .eq("provider", data.code)
      .in("service_id", data.serviceIds);
    if (error) throw new Error(error.message);
    const ids = (services ?? []).map((s: any) => s.id);
    if (ids.length === 0) return { changed: 0 };
    const publish = data.activate ?? false;
    // Reuse the publish path so product rows stay consistent.
    const { data: rows } = await db.from("provider_services").select("*").in("id", ids);
    for (const s of rows ?? []) {
      const { data: product } = await db
        .from("products")
        .select("id")
        .eq("provider", s.provider)
        .eq("provider_service_id", String(s.service_id))
        .maybeSingle();
      if (product) {
        await db.from("products").update({ is_active: publish }).eq("id", product.id);
      } else if (publish) {
        await db.from("products").insert({
          provider: s.provider,
          provider_service_id: String(s.service_id),
          platform: s.platform ?? "Other",
          category: s.category,
          display_name: s.name,
          description: s.description,
          is_active: true,
          sort_order: 0,
        });
      }
      await db.from("provider_services").update({ is_published: publish }).eq("id", s.id);
    }
    await audit(context, "provider_services_import", data.code, { count: ids.length, published: publish });
    return { changed: ids.length };
  });

/** Admin: set/clear failover backup provider on a product. */
export const setProductBackup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { productId: string; backup_provider: string | null; backup_provider_service_id: string | null }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    if (data.backup_provider && data.backup_provider_service_id) {
      const { data: ps } = await db
        .from("provider_services")
        .select("service_id")
        .eq("provider", data.backup_provider)
        .eq("service_id", data.backup_provider_service_id)
        .maybeSingle();
      if (!ps) throw new Error("Backup service not found for that provider");
    }
    const { error } = await db
      .from("products")
      .update({
        backup_provider: data.backup_provider,
        backup_provider_service_id: data.backup_provider_service_id,
      })
      .eq("id", data.productId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
