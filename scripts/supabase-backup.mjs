#!/usr/bin/env node
/**
 * AuraBoost Supabase logical backup, verification and guarded restore helper.
 *
 * Commands:
 *   node scripts/supabase-backup.mjs backup [--out backups] [--tables a,b,c]
 *   node scripts/supabase-backup.mjs verify --dir backups/<stamp>|latest
 *   node scripts/supabase-backup.mjs restore --dir backups/<stamp> --target-url URL --target-key KEY --allow-nonprod
 *   node scripts/supabase-backup.mjs list-tables
 *
 * Backup uses the Supabase REST API with the service-role key from the environment.
 * It writes one gzip JSON file per table plus a SHA-256 manifest. It NEVER backs up
 * provider_credentials (supplier API secrets) or Telegram session tokens.
 *
 * Restore refuses the production project reference and refuses a target where the
 * backed-up auth users do not exist. Supplier API keys must be re-entered by hand
 * after a restore.
 */
import { createHash } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";

const PRODUCTION_REF_DEFAULT = "uziutxsyqibpjcafbihj";
const PRODUCTION_REF = process.env.PRODUCTION_SUPABASE_REF || PRODUCTION_REF_DEFAULT;

// Critical business tables first, then supporting tables. FK-safe restore order.
const TABLES = [
  "providers",
  "provider_services",
  "provider_service_price_history",
  "services",
  "products",
  "marketplace_favourites",
  "customer_profiles",
  "wallets",
  "loyalty_levels",
  "customer_loyalty",
  "customer_loyalty_badges",
  "loyalty_events",
  "orders",
  "transactions",
  "funding_requests",
  "paystack_payments",
  "catalogue_alerts",
  "webhook_events",
  "support_tickets",
  "support_ticket_messages",
  "support_messages",
  "catalog_updates",
  "contact_messages",
  "user_roles",
  "admin_settings",
  "app_settings",
  "admin_audit_log",
  "fx_rates",
  "provider_balance_cache",
  "site_info",
  "site_settings",
  "tg_admins",
  "tg_customers",
  "tg_messages",
  "tg_settings",
  "tg_tickets",
];

const EXCLUDED_TABLES = [
  {
    table: "provider_credentials",
    reason: "Supplier API secrets. Re-enter keys in Admin after a restore.",
  },
  { table: "tg_sessions", reason: "Telegram login session tokens." },
];

const PAGE = 1000;

function fail(message) {
  console.error(`ERROR: ${message}`);
  process.exit(1);
}

function args(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) {
        out[key] = next;
        i++;
      } else out[key] = true;
    } else out._.push(token);
  }
  return out;
}

function configFromEnv() {
  const url = String(process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || "");
  if (!url || !key)
    fail("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in the environment.");
  return { url, key };
}

function projectRef(url) {
  try {
    return new URL(url).hostname.split(".")[0];
  } catch {
    fail(`Invalid Supabase URL: ${url}`);
  }
}

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function stamp() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

async function rest(url, key, path, init = {}) {
  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers || {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`${init.method || "GET"} ${path} -> HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  return res;
}

async function fetchAllRows(url, key, table) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const to = from + PAGE - 1;
    const res = await rest(url, key, `${table}?select=*`, {
      headers: { Range: `${from}-${to}`, Prefer: "count=exact" },
    });
    const batch = await res.json();
    if (!Array.isArray(batch)) throw new Error(`Unexpected response for ${table}`);
    rows.push(...batch);
    if (batch.length < PAGE) break;
  }
  return rows;
}

async function listAuthUsers(url, key) {
  const users = [];
  for (let page = 1; page <= 50; page++) {
    const res = await fetch(`${url}/auth/v1/admin/users?page=${page}&per_page=${PAGE}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" },
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`GET auth users -> HTTP ${res.status}: ${text.slice(0, 200)}`);
    }
    const json = await res.json();
    const batch = Array.isArray(json) ? json : (json.users ?? []);
    // Keep identity/account metadata only. Never export password hashes or refresh tokens.
    for (const user of batch) {
      users.push({
        id: user.id,
        email: user.email ?? null,
        phone: user.phone ?? null,
        created_at: user.created_at ?? null,
        email_confirmed_at: user.email_confirmed_at ?? null,
        last_sign_in_at: user.last_sign_in_at ?? null,
        app_metadata: user.app_metadata ?? {},
        user_metadata: user.user_metadata ?? {},
      });
    }
    if (batch.length < PAGE) break;
  }
  return users;
}

async function commandBackup(opts) {
  const { url, key } = configFromEnv();
  const ref = projectRef(url);
  const outRoot = resolve(String(opts.out || "backups"));
  const dir = join(outRoot, stamp());
  mkdirSync(dir, { recursive: true });

  const tableList = opts.tables
    ? String(opts.tables)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : TABLES;
  const manifest = {
    format: "auraboost-supabase-backup-v1",
    createdAt: new Date().toISOString(),
    projectRef: ref,
    tables: {},
    authUsers: null,
    excluded: [
      ...EXCLUDED_TABLES,
      {
        table: "auth.users (passwords)",
        reason:
          "Password hashes and refresh tokens are not exported. Auth metadata is exported without secrets.",
      },
    ],
    notes:
      "Restore is only allowed to a non-production Supabase project. Supplier API keys are not included.",
  };

  for (const table of tableList) {
    if (table === "provider_credentials" || table === "tg_sessions") {
      console.warn(`Skipping excluded table ${table}`);
      continue;
    }
    const rows = await fetchAllRows(url, key, table);
    const json = Buffer.from(JSON.stringify(rows), "utf8");
    const gz = gzipSync(json, { level: 9 });
    const file = `${table}.json.gz`;
    writeFileSync(join(dir, file), gz);
    manifest.tables[table] = {
      file,
      rows: rows.length,
      bytes: gz.length,
      rawBytes: json.length,
      sha256: sha256(json),
      gzipSha256: sha256(gz),
    };
    console.log(
      `  ${table.padEnd(32)} ${String(rows.length).padStart(6)} rows  ${gz.length} bytes`,
    );
  }

  const users = await listAuthUsers(url, key);
  const usersJson = Buffer.from(JSON.stringify(users), "utf8");
  const usersGz = gzipSync(usersJson, { level: 9 });
  writeFileSync(join(dir, "auth-users.json.gz"), usersGz);
  manifest.authUsers = {
    file: "auth-users.json.gz",
    count: users.length,
    bytes: usersGz.length,
    sha256: sha256(usersJson),
    gzipSha256: sha256(usersGz),
  };

  writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest, null, 2));
  console.log(`Backup written to ${dir}`);
  console.log(`Manifest: ${join(dir, "manifest.json")}`);
  console.log(
    "Run verify before relying on this backup: node scripts/supabase-backup.mjs verify --dir latest",
  );
}

function resolveBackupDir(dirArg) {
  const root = resolve("backups");
  if (!dirArg || dirArg === "latest") {
    if (!existsSync(root)) fail("No backups directory found. Run backup first.");
    const dirs = readdirSync(root)
      .map((name) => join(root, name))
      .filter((p) => statSync(p).isDirectory())
      .sort();
    if (!dirs.length) fail("No backup folders found.");
    return dirs[dirs.length - 1];
  }
  const given = resolve(String(dirArg));
  if (existsSync(given)) return given;
  const underRoot = join(root, String(dirArg));
  if (existsSync(underRoot)) return underRoot;
  fail(`Backup folder not found: ${dirArg}`);
}

function loadBackup(dir) {
  const manifestPath = join(dir, "manifest.json");
  if (!existsSync(manifestPath)) fail(`manifest.json not found in ${dir}`);
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  if (manifest.format !== "auraboost-supabase-backup-v1")
    fail("Unsupported backup manifest format.");
  return manifest;
}

function readTable(dir, entry) {
  const rawGz = readFileSync(join(dir, entry.file));
  if (sha256(rawGz) !== entry.gzipSha256) throw new Error(`${entry.file}: gzip checksum mismatch`);
  const raw = gunzipSync(rawGz);
  if (raw.length !== entry.rawBytes && entry.rawBytes != null)
    throw new Error(`${entry.file}: size mismatch`);
  if (sha256(raw) !== entry.sha256) throw new Error(`${entry.file}: content checksum mismatch`);
  const rows = JSON.parse(raw.toString("utf8"));
  if (!Array.isArray(rows)) throw new Error(`${entry.file}: expected an array`);
  const expected = entry.rows ?? entry.count;
  if (expected != null && rows.length !== expected)
    throw new Error(`${entry.file}: row count mismatch (${rows.length} vs ${expected})`);
  return rows;
}

function commandVerify(opts) {
  const dir = resolveBackupDir(opts.dir);
  const manifest = loadBackup(dir);
  let totalRows = 0;
  let failures = 0;
  for (const [table, entry] of Object.entries(manifest.tables)) {
    try {
      const rows = readTable(dir, entry);
      totalRows += rows.length;
      console.log(`  OK  ${table.padEnd(32)} ${rows.length} rows`);
    } catch (error) {
      failures++;
      console.error(`  FAIL ${table.padEnd(31)} ${error.message}`);
    }
  }
  if (manifest.authUsers) {
    try {
      const users = readTable(dir, manifest.authUsers);
      console.log(`  OK  ${"auth users (metadata)".padEnd(32)} ${users.length} rows`);
    } catch (error) {
      failures++;
      console.error(`  FAIL auth users: ${error.message}`);
    }
  }
  if (failures > 0) fail(`Backup verification failed for ${failures} file(s).`);
  console.log(
    `VERIFIED ${dir}: ${Object.keys(manifest.tables).length} tables, ${totalRows} rows, created ${manifest.createdAt}`,
  );
}

async function commandListTables() {
  const { url, key } = configFromEnv();
  const res = await fetch(`${url}/rest/v1/`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  if (!res.ok) fail(`Cannot read REST schema: HTTP ${res.status}`);
  const json = await res.json();
  const names = Object.keys(json.paths || {})
    .filter((p) => p.startsWith("/") && p.length > 1 && !p.startsWith("/rpc/"))
    .map((p) => p.slice(1))
    .sort();
  console.log(names.join("\n"));
}

async function commandRestore(opts) {
  if (!opts["allow-nonprod"])
    fail("Restore requires --allow-nonprod. Production data must never be overwritten.");
  const targetUrl = String(opts["target-url"] || "").replace(/\/+$/, "");
  const targetKey = String(opts["target-key"] || "");
  if (!targetUrl || !targetKey)
    fail("Restore needs --target-url and --target-key for the separate staging project.");
  const targetRef = projectRef(targetUrl);
  if (targetRef === PRODUCTION_REF)
    fail(`Refusing to restore into the production project (${PRODUCTION_REF}).`);

  const dir = resolveBackupDir(opts.dir);
  const manifest = loadBackup(dir);
  console.log(`Backup verified source project: ${manifest.projectRef}`);
  console.log(`Restore target project: ${targetRef}`);

  // Every backed-up auth user must exist in the staging project so foreign keys keep their meaning.
  const backupUsers = manifest.authUsers ? readTable(dir, manifest.authUsers) : [];
  const targetRes = await fetch(`${targetUrl}/auth/v1/admin/users?page=1&per_page=1000`, {
    headers: { apikey: targetKey, Authorization: `Bearer ${targetKey}` },
  });
  if (!targetRes.ok) fail(`Cannot list target auth users: HTTP ${targetRes.status}`);
  const targetJson = await targetRes.json();
  const targetUsers = Array.isArray(targetJson) ? targetJson : (targetJson.users ?? []);
  const targetIds = new Set(targetUsers.map((u) => u.id));
  const missing = backupUsers.filter((u) => !targetIds.has(u.id));
  if (missing.length) {
    fail(
      `Target staging project is missing ${missing.length} auth user(s) from the backup. Create matching auth users in staging first (same UUIDs) or restore auth with a database dump. No data was written.`,
    );
  }

  for (const [table, entry] of Object.entries(manifest.tables)) {
    const rows = readTable(dir, entry);
    if (!rows.length) {
      console.log(`  ${table.padEnd(32)} 0 rows (skipped)`);
      continue;
    }
    let done = 0;
    for (let i = 0; i < rows.length; i += 500) {
      const chunk = rows.slice(i, i + 500);
      await rest(targetUrl, targetKey, table, {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify(chunk),
      });
      done += chunk.length;
    }
    console.log(`  ${table.padEnd(32)} ${done} rows restored`);
  }
  console.log(
    "Restore complete. Re-enter supplier API keys in Admin → N1 Panel, then verify RLS, counts and relationships in staging.",
  );
}

async function main() {
  const opts = args(process.argv.slice(2));
  const command = opts._[0];
  if (command === "backup") return commandBackup(opts);
  if (command === "verify") return commandVerify(opts);
  if (command === "list-tables") return commandListTables();
  if (command === "restore") return commandRestore(opts);
  console.error(
    "Usage:\n  node scripts/supabase-backup.mjs backup [--out backups]\n  node scripts/supabase-backup.mjs verify --dir latest\n  node scripts/supabase-backup.mjs restore --dir latest --target-url URL --target-key KEY --allow-nonprod\n  node scripts/supabase-backup.mjs list-tables",
  );
  process.exit(command ? 1 : 0);
}

main().catch((error) => {
  console.error(error?.stack || error);
  process.exit(1);
});
