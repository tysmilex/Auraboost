// Generic multi-provider SMM panel client (server-only).
//
// Credentials live in `provider_credentials`, a table with RLS enabled and no
// policies, granted only to `service_role`. They are never selected by browser
// code and never returned from a server function.
//
// Protocol: the SMM "Perfect Panel" v2 API — form-encoded POST to the provider's
// API URL with a `key` field plus an `action` (balance / services / add / status).

import { supabaseAdmin as supabaseAdminTyped } from "@/integrations/supabase/client.server";

// The generated Database types lag behind new provider columns/tables; this module
// owns those tables, so it reads through an untyped handle.
const supabaseAdmin = supabaseAdminTyped as any;

export type ProviderRow = {
  id: string;
  code: string;
  name: string;
  api_url: string;
  api_key_env: string | null;
  is_active: boolean;
  balance: number | null;
  balance_currency: string | null;
  balance_updated_at: string | null;
  low_balance_threshold: number | null;
  currency: string | null;
  fx_rate_to_ngn?: number | string | null;
  last_error: string | null;
  last_error_at: string | null;
  last_tested_at: string | null;
  last_test_ok: boolean | null;
  last_test_message: string | null;
  last_success_at: string | null;
};

const TIMEOUT_MS = 20_000;

/** Reject anything that is not a public http(s) endpoint (basic SSRF guard). */
export function validateProviderUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(String(raw).trim());
  } catch {
    throw new Error("Enter a valid API URL, for example https://panel.example.com/api/v2");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("The API URL must start with https://");
  }
  const host = url.hostname.toLowerCase();
  const blocked =
    host === "localhost" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host.endsWith(".local") ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host);
  if (blocked) throw new Error("The API URL must point to a public host, not a private or local address.");
  return url.toString();
}

/** Turn a provider's response into a JSON object, with readable errors. */
async function readProviderResponse(res: Response, providerName: string) {
  const text = await res.text();
  if (!res.ok && !text.trim()) {
    throw new Error(`${providerName} answered HTTP ${res.status} with an empty body`);
  }
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    const snippet = text.replace(/\s+/g, " ").trim().slice(0, 160);
    throw new Error(
      `${providerName} did not return JSON (HTTP ${res.status}).` + (snippet ? ` Response starts: ${snippet}` : ""),
    );
  }
  if (json && typeof json === "object" && json.error) throw new Error(String(json.error));
  return json;
}

/**
 * POST a form-encoded request to a provider's API URL.
 * Read-only actions get one retry after a network error or HTTP 5xx response.
 * `action=add` is never retried automatically, so an order cannot be submitted twice.
 */
async function postProvider(
  args: { name: string; apiUrl: string; apiKey: string },
  body: Record<string, string | number>,
) {
  const form = new URLSearchParams({
    key: args.apiKey,
    ...Object.fromEntries(Object.entries(body).map(([k, v]) => [k, String(v)])),
  });
  const retries = String(body.action ?? "") === "add" ? 0 : 1;
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    let res: Response;
    try {
      res = await fetch(args.apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
        body: form.toString(),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (e: any) {
      const reason =
        e?.name === "TimeoutError"
          ? `no response within ${TIMEOUT_MS / 1000}s`
          : String(e?.cause?.code ?? e?.message ?? "network error");
      lastError = new Error(`Could not reach ${args.name}: ${reason}`);
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 300));
        continue;
      }
      throw lastError;
    }
    if (res.status >= 500 && attempt < retries) {
      await res.text().catch(() => "");
      await new Promise((resolve) => setTimeout(resolve, 300));
      continue;
    }
    return readProviderResponse(res, args.name);
  }
  throw lastError instanceof Error ? lastError : new Error(`Could not reach ${args.name}`);
}

/** Read the stored key for a provider from the server-only credentials table. */
export async function getProviderApiKey(provider: Pick<ProviderRow, "id" | "name">): Promise<string> {
  const { data } = await supabaseAdmin
    .from("provider_credentials")
    .select("api_key")
    .eq("provider_id", provider.id)
    .maybeSingle();
  const stored = String((data as any)?.api_key ?? "").trim();
  if (stored) return stored;
  throw new Error(
    `No API key is saved for ${provider.name}. Open Admin → N1 Panel and save the key there.`,
  );
}

/**
 * Resolve which provider to use. An explicit code wins; otherwise the oldest
 * active provider is used, so the app is never hard-coded to one supplier.
 */
export async function resolveProviderCode(preferred?: string | null): Promise<string> {
  const wanted = String(preferred ?? "").trim();
  if (wanted) {
    const { data } = await supabaseAdmin.from("providers").select("code").eq("code", wanted).maybeSingle();
    if (data) return data.code;
  }
  const { data } = await supabaseAdmin
    .from("providers")
    .select("code")
    .eq("is_active", true)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (!data) {
    throw new Error("No SMM provider is connected yet. Add one on the Providers page first.");
  }
  return data.code;
}

export async function loadProvider(code: string): Promise<ProviderRow> {
  const resolved = await resolveProviderCode(code);
  const { data, error } = await supabaseAdmin.from("providers").select("*").eq("code", resolved).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error(`Provider "${resolved}" is not configured`);
  return data as unknown as ProviderRow;
}

/** Lower-level call with an already-loaded provider row (used by cron hooks). */
async function markProviderSuccess(providerId: string) {
  await supabaseAdmin
    .from("providers")
    .update({ last_success_at: new Date().toISOString(), last_error: null, last_error_at: null })
    .eq("id", providerId);
}

export async function callProviderRaw(provider: ProviderRow, body: Record<string, string | number>) {
  if (!provider.is_active) throw new Error(`Provider ${provider.code} is disabled`);
  try {
    const result = await postProvider(
      { name: provider.name, apiUrl: provider.api_url, apiKey: await getProviderApiKey(provider) },
      body,
    );
    await markProviderSuccess(provider.id);
    return result;
  } catch (e: any) {
    await supabaseAdmin
      .from("providers")
      .update({ last_error: String(e?.message ?? e).slice(0, 500), last_error_at: new Date().toISOString() })
      .eq("id", provider.id);
    throw e;
  }
}

/** Call the provider configured as `code` (or the default provider). */
export async function callProvider(code: string, body: Record<string, string | number>) {
  const provider = await loadProvider(code);
  try {
    const result = await postProvider(
      { name: provider.name, apiUrl: provider.api_url, apiKey: await getProviderApiKey(provider) },
      body,
    );
    await markProviderSuccess(provider.id);
    return result;
  } catch (e: any) {
    await supabaseAdmin
      .from("providers")
      .update({
        last_error: String(e?.message ?? e).slice(0, 500),
        last_error_at: new Date().toISOString(),
      })
      .eq("id", provider.id);
    throw e;
  }
}

export type ProbeResult = {
  ok: boolean;
  status?: "connected" | "failed" | "unsupported";
  balance?: number | null;
  currency?: string | null;
  message: string;
  latencyMs?: number;
};

/**
 * Genuine connection test: contacts the provider's API with `action=balance`.
 * A provider is only marked connected when it answers with a valid payload.
 */
export async function probeProvider(args: { name: string; apiUrl: string; apiKey: string }): Promise<ProbeResult> {
  const started = Date.now();
  const url = validateProviderUrl(args.apiUrl);
  const key = String(args.apiKey ?? "").trim();
  if (!key) return { ok: false, status: "failed", message: "An API key is required to test the connection." };
  try {
    const json = await postProvider({ name: args.name || "Provider", apiUrl: url, apiKey: key }, { action: "balance" });
    const latencyMs = Date.now() - started;
    const balance = json?.balance != null ? Number(json.balance) : null;
    const currency = json?.currency != null ? String(json.currency).toUpperCase() : null;
    if (balance != null && Number.isFinite(balance)) {
      return {
        ok: true,
        status: "connected",
        balance,
        currency,
        latencyMs,
        message: `Connected. Balance ${balance.toLocaleString()} ${currency ?? ""}`.trim() + ` (${latencyMs} ms).`,
      };
    }
    if (json?.services || Array.isArray(json)) {
      return {
        ok: true,
        status: "connected",
        balance: null,
        currency: null,
        latencyMs,
        message: `Connected, but this panel does not report a balance through the standard endpoint (${latencyMs} ms).`,
      };
    }
    return {
      ok: false,
      status: "unsupported",
      latencyMs,
      message: "The provider answered, but without a balance. Balance reporting may be unsupported on this panel.",
    };
  } catch (e: any) {
    return { ok: false, status: "failed", message: String(e?.message ?? e), latencyMs: Date.now() - started };
  }
}

/** Persist the outcome of a connection test. */
export async function recordProbe(providerId: string, result: ProbeResult) {
  const patch: Record<string, any> = {
    last_tested_at: new Date().toISOString(),
    last_test_ok: result.ok,
    last_test_message: result.message.slice(0, 500),
  };
  if (result.ok && result.balance != null) {
    patch.balance = result.balance;
    patch.balance_currency = result.currency;
    patch.balance_updated_at = new Date().toISOString();
    patch.last_error = null;
    patch.last_error_at = null;
  }
  await supabaseAdmin.from("providers").update(patch as any).eq("id", providerId);
}

const PLATFORM_KEYWORDS: Array<[RegExp, string]> = [
  [/instagram|\binsta\b|\big\b/i, "Instagram"],
  [/tiktok|tik\s?tok/i, "TikTok"],
  [/youtube|\byt\b/i, "YouTube"],
  [/twitter|(^|\b)x(\b|$)/i, "Twitter"],
  [/facebook|\bfb\b/i, "Facebook"],
  [/linkedin/i, "LinkedIn"],
  [/telegram/i, "Telegram"],
  [/whatsapp/i, "WhatsApp"],
  [/spotify/i, "Spotify"],
  [/twitch/i, "Twitch"],
  [/threads/i, "Threads"],
  [/website|traffic/i, "Website"],
];

export function detectPlatform(category: string, name: string): string {
  const hay = `${category} ${name}`;
  for (const [rx, label] of PLATFORM_KEYWORDS) if (rx.test(hay)) return label;
  return "Other";
}
