import { createFileRoute } from "@tanstack/react-router";
import { classifyN1Status } from "@/lib/n1/n1-monitor";

/**
 * GET /api/health — configuration health for the running server.
 *
 * Required environment names and supplier credential state are reported, never
 * values, lengths or prefixes. Paystack is optional: when its keys are missing,
 * online wallet funding is off and the missing names appear in degraded.
 * N1 Panel is the single active supplier.
 */
export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        const { getEnvStatus } = await import("@/lib/env-check.server");
        const status = getEnvStatus();
        const missing = [...status.missing];
        const degraded = [...status.degraded];
        const warnings = [...status.warnings];
        let suppliers: Array<Record<string, unknown>> = [];

        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const db = supabaseAdmin as any;
          const { data: providers, error } = await db
            .from("providers")
            .select(
              "id, code, name, is_active, api_key_env, balance, balance_currency, balance_updated_at, last_success_at, last_error, last_error_at, last_test_ok, last_tested_at, last_test_message, services_synced_at, last_sync_status, last_sync_message",
            )
            .order("code");
          if (error) throw new Error(error.message);
          const { data: creds } = await db.from("provider_credentials").select("provider_id");
          const withCreds = new Set((creds ?? []).map((row: any) => String(row.provider_id)));

          suppliers = (providers ?? []).map((provider: any) => {
            const keySource = withCreds.has(String(provider.id)) ? "database" : "none";
            const monitorStatus = classifyN1Status({
              isActive: Boolean(provider.is_active),
              keySource,
              lastTestOk: provider.last_test_ok,
              lastTestMessage: provider.last_test_message,
              lastError: provider.last_error,
              lastErrorAt: provider.last_error_at,
              lastSuccessAt: provider.last_success_at,
              servicesSyncedAt: provider.services_synced_at,
              lastSyncStatus: provider.last_sync_status,
            });
            if (provider.is_active && keySource === "none") {
              degraded.push({
                name: `provider_credential:${provider.code}`,
                effect: `orders for ${provider.name}; save its API key in Admin → N1 Panel`,
              });
            }
            return {
              code: provider.code,
              name: provider.name,
              active: Boolean(provider.is_active),
              credentials: keySource === "database" ? "saved" : "missing",
              status: monitorStatus,
              lastSuccessAt: provider.last_success_at,
              lastSyncAt: provider.services_synced_at,
              lastSyncStatus: provider.last_sync_status,
              lastError: provider.last_error,
              balanceUpdatedAt: provider.balance_updated_at,
            };
          });
        } catch (error) {
          warnings.push("Supplier status could not be read from the database.");
        }

        const ok = missing.length === 0;
        const paystackSecret = String(process.env.PAYSTACK_SECRET_KEY ?? "").trim();
        const paystackPublic = String(process.env.PAYSTACK_PUBLIC_KEY ?? "").trim();
        const paystackWebhookSecret = String(process.env.PAYSTACK_WEBHOOK_SECRET ?? "").trim();
        return Response.json(
          {
            ok,
            missing,
            degraded,
            warnings,
            suppliers,
            paystack: {
              enabled: Boolean(paystackSecret),
              mode: !paystackSecret ? "inactive" : paystackSecret.startsWith("sk_live_") ? "live" : "test",
              publicKeyConfigured: Boolean(paystackPublic),
              webhookSigningSecretConfigured: Boolean(paystackWebhookSecret),
              webhookVerification: paystackWebhookSecret
                ? "signing_secret"
                : paystackSecret
                  ? "secret_key"
                  : "disabled",
              callbackUrl: "https://auraboost.online/api/paystack/callback",
              webhookUrl: "https://auraboost.online/api/paystack/webhook",
            },
            checkedAt: new Date().toISOString(),
          },
          {
            status: ok ? 200 : 503,
            headers: { "cache-control": "no-store" },
          },
        );
      },
    },
  },
});
