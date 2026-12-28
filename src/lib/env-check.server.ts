/**
 * Startup configuration check.
 *
 * A missing environment variable used to ship silently: the deploy succeeded,
 * the server started, and only a customer saw the damage. This module names
 * missing variables once at startup and backs /api/health.
 *
 * It reports variable NAMES and effects only. It never prints or returns a
 * value, a length or a prefix.
 *
 * Paystack keys are optional here so the site stays up while keys are being
 * connected. When they are missing, online wallet funding is off and
 * /api/health lists them as degraded. N1 Panel is the single active supplier;
 * its API key lives in the server-only provider_credentials table and is
 * checked by /api/health.
 */

type EnvMap = Record<string, string | undefined>;

export type EnvStatus = {
  ok: boolean;
  missing: string[];
  degraded: Array<{ name: string; effect: string }>;
  warnings: string[];
};

type Requirement = {
  names: string[];
  required: boolean;
  effect: string;
  builtAtBuild: boolean;
};

const REQUIREMENTS: Requirement[] = [
  {
    names: ["VITE_SUPABASE_URL"],
    required: true,
    builtAtBuild: true,
    effect: "the browser Supabase client (sign in, sign up, catalog)",
  },
  {
    names: ["VITE_SUPABASE_PUBLISHABLE_KEY", "VITE_SUPABASE_ANON_KEY"],
    required: true,
    builtAtBuild: true,
    effect: "the browser Supabase client (sign in, sign up, catalog)",
  },
  {
    names: ["SUPABASE_URL"],
    required: true,
    builtAtBuild: false,
    effect: "server-side database access",
  },
  {
    names: ["SUPABASE_SERVICE_ROLE_KEY"],
    required: true,
    builtAtBuild: false,
    effect: "server-side database writes (orders, wallets, catalog sync)",
  },
  {
    names: ["SUPABASE_PUBLISHABLE_KEY", "SUPABASE_ANON_KEY"],
    required: true,
    builtAtBuild: false,
    effect: "authenticated server functions (user sessions and admin checks)",
  },
  {
    names: ["CRON_SECRET"],
    required: false,
    builtAtBuild: false,
    effect: "the background sync timers (they answer 503 without it)",
  },
  {
    names: ["PAYSTACK_SECRET_KEY"],
    required: false,
    builtAtBuild: false,
    effect: "online wallet funding through Paystack (initialization, verification, webhooks)",
  },
  {
    names: ["PAYSTACK_PUBLIC_KEY"],
    required: false,
    builtAtBuild: false,
    effect: "the Paystack public key for the frontend",
  },
  {
    names: ["PAYSTACK_WEBHOOK_SECRET"],
    required: false,
    builtAtBuild: false,
    effect: "Paystack-Signature webhook checks (falls back to PAYSTACK_SECRET_KEY for the legacy header)",
  },
  {
    names: ["ABOKIFOREX_API_KEY"],
    required: false,
    builtAtBuild: false,
    effect:
      "the direct Aboki Forex API feed (AbokiRate is still monitored; the Aboki Forex API needs a paid plan)",
  },
];

function isSet(map: EnvMap, name: string): boolean {
  const value = map[name];
  return typeof value === "string" && value.trim() !== "";
}

function isSetAnywhere(map: EnvMap, names: string[]): boolean {
  return names.some((name) => isSet(map, name));
}

export function evaluateEnv(runtime: EnvMap, built: EnvMap): EnvStatus {
  const missing: string[] = [];
  const degraded: Array<{ name: string; effect: string }> = [];
  const warnings: string[] = [];

  for (const requirement of REQUIREMENTS) {
    const documented = requirement.names[0];
    const inRuntime = isSetAnywhere(runtime, requirement.names);
    const inBuild = isSetAnywhere(built, requirement.names);
    const present = requirement.builtAtBuild ? inBuild || inRuntime : inRuntime;

    if (!present) {
      if (requirement.required) missing.push(documented);
      else degraded.push({ name: documented, effect: requirement.effect });
      continue;
    }

    if (requirement.builtAtBuild && inRuntime && !inBuild) {
      warnings.push(
        `${documented} is set at runtime but was not present at build time, so the browser bundle was built without it. Set it in the hosting environment and redeploy.`,
      );
    }
  }

  return { ok: missing.length === 0, missing, degraded, warnings };
}

function readRuntimeEnv(): EnvMap {
  return typeof process !== "undefined" ? ((process.env ?? {}) as EnvMap) : {};
}

function readBuiltEnv(): EnvMap {
  return ((import.meta as unknown as { env?: EnvMap }).env) ?? {};
}

let cached: EnvStatus | undefined;

export function getEnvStatus(): EnvStatus {
  if (!cached) cached = evaluateEnv(readRuntimeEnv(), readBuiltEnv());
  return cached;
}

let logged = false;

export function logEnvStatus(
  status: EnvStatus = getEnvStatus(),
  sink: Pick<Console, "error" | "info" | "warn"> = console,
): void {
  if (logged) return;
  logged = true;

  for (const name of status.missing) {
    const requirement = REQUIREMENTS.find((r) => r.names[0] === name);
    sink.error(`[config] MISSING required variable ${name} — ${requirement?.effect ?? "part of the site"} will not work.`);
  }

  for (const warning of status.warnings) {
    sink.error(`[config] ${warning}`);
  }

  for (const item of status.degraded) {
    sink.warn(`[config] optional variable ${item.name} is not set, so this is off: ${item.effect}.`);
  }

  if (status.ok) {
    const disabled = status.degraded.length
      ? ` ${status.degraded.length} optional feature(s) disabled.`
      : "";
    sink.info(`[config] Environment check passed: all required variables are set.${disabled}`);
  } else {
    sink.error(
      `[config] Environment check FAILED: ${status.missing.length} required variable(s) missing (${status.missing.join(", ")}). Set them in the hosting environment; see .env.example and docs/DEPLOY-RENDER.md.`,
    );
  }
}
