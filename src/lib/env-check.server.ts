/**
 * Startup configuration check.
 *
 * A missing environment variable used to ship silently: the deploy succeeded,
 * the server started, and only a customer saw the damage (a blank page, or a
 * feature that quietly refused to work). This module names every missing
 * variable once, when the process starts, and backs the /api/health endpoint.
 *
 * It reports variable NAMES and what each one switches on. It never prints or
 * returns a value, a length or a prefix.
 */

type EnvMap = Record<string, string | undefined>;

export type EnvStatus = {
  /** True when every required variable is present. */
  ok: boolean;
  /** Required variables that are absent, by name. */
  missing: string[];
  /** Optional variables that are absent, with the feature they switch off. */
  degraded: Array<{ name: string; effect: string }>;
  /** Non-fatal configuration notes (for example a public value missing from the build). */
  warnings: string[];
};

type Requirement = {
  /** Names that satisfy this requirement; the first one is the documented name. */
  names: string[];
  /** Required: the site cannot work without it. */
  required: boolean;
  /** What stops working when it is absent. */
  effect: string;
  /** True for VITE_* values, which Vite bakes into the browser bundle at build time. */
  builtAtBuild: boolean;
};

const REQUIREMENTS: Requirement[] = [
  // The browser only ever sees VITE_* values: the server's SUPABASE_URL or
  // SUPABASE_ANON_KEY cannot stand in for them, so they are not accepted here.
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
    names: ["CRON_SECRET"],
    required: false,
    builtAtBuild: false,
    effect: "the background sync timers (they answer 503 without it)",
  },
  {
    names: ["PAYSTACK_SECRET_KEY"],
    required: false,
    builtAtBuild: false,
    effect: "Paystack checkout verification and payment webhooks",
  },
  {
    names: ["THEKCLAUT_API_KEY"],
    required: false,
    builtAtBuild: false,
    effect: "orders for TheKclaut services",
  },
  {
    names: ["N1PANEL_API_KEY"],
    required: false,
    builtAtBuild: false,
    effect: "orders for N1Panel services",
  },
  {
    names: ["ANTHROPIC_API_KEY"],
    required: false,
    builtAtBuild: false,
    effect: "the account access troubleshooter on the Support page",
  },
];

function isSet(map: EnvMap, name: string): boolean {
  const value = map[name];
  return typeof value === "string" && value.trim() !== "";
}

function isSetAnywhere(map: EnvMap, names: string[]): boolean {
  return names.some((name) => isSet(map, name));
}

/**
 * Pure check, so it can be reasoned about (and tested) without a running
 * server. `runtime` is process.env; `built` holds the values Vite baked in.
 */
export function evaluateEnv(runtime: EnvMap, built: EnvMap): EnvStatus {
  const missing: string[] = [];
  const degraded: Array<{ name: string; effect: string }> = [];
  const warnings: string[] = [];

  for (const requirement of REQUIREMENTS) {
    const documented = requirement.names[0];
    const inRuntime = isSetAnywhere(runtime, requirement.names);
    const inBuild = isSetAnywhere(built, requirement.names);

    // Server-only values are read from process.env. A public (VITE_*) value is
    // reported through the build as well, because that is the copy the browser
    // received; setting it after the build does not change the shipped bundle.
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

/** Cached for the life of the process: the environment does not change while it runs. */
export function getEnvStatus(): EnvStatus {
  if (!cached) cached = evaluateEnv(readRuntimeEnv(), readBuiltEnv());
  return cached;
}

let logged = false;

/**
 * Print the result once, at startup. Only names and their effects are printed.
 * `sink` is injectable so the output can be checked without a real console.
 */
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
