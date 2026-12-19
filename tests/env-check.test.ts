import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateEnv } from "../src/lib/env-check.server.ts";

const BASE = {
  VITE_SUPABASE_URL: "https://example.supabase.co",
  VITE_SUPABASE_PUBLISHABLE_KEY: "public-key",
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  SUPABASE_PUBLISHABLE_KEY: "public-key",
};

test("required runtime and build configuration passes without Paystack or legacy supplier keys", () => {
  const status = evaluateEnv(BASE, BASE);
  assert.equal(status.ok, true);
  assert.deepEqual(status.missing, []);
  assert.equal(
    status.degraded.some((item) => item.name === "PAYSTACK_SECRET_KEY"),
    false,
  );
  assert.equal(
    status.degraded.some((item) => item.name.includes("ANTHROPIC")),
    false,
  );
  assert.equal(
    status.degraded.some((item) => item.name.includes("THEKCLAUT")),
    false,
  );
});

test("missing server service key is reported as required", () => {
  const runtime = { ...BASE, SUPABASE_SERVICE_ROLE_KEY: "" };
  const status = evaluateEnv(runtime, BASE);
  assert.equal(status.ok, false);
  assert.deepEqual(status.missing, ["SUPABASE_SERVICE_ROLE_KEY"]);
});

test("missing CRON_SECRET only disables timers, not the site", () => {
  const status = evaluateEnv(BASE, BASE);
  assert.equal(status.ok, true);
  assert.ok(status.degraded.some((item) => item.name === "CRON_SECRET"));
});

test("a Vite variable added after build produces a warning, not a silent failure", () => {
  const built = { ...BASE, VITE_SUPABASE_URL: "" };
  const status = evaluateEnv(BASE, built);
  assert.equal(status.ok, true);
  assert.ok(status.warnings.some((warning) => warning.includes("VITE_SUPABASE_URL")));
});
