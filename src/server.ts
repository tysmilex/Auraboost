import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { logEnvStatus } from "./lib/env-check.server";
import { renderErrorPage } from "./lib/error-page";

// Runs once, when the server process starts: name any missing configuration in
// the host's log instead of letting it surface later as a broken page.
logEnvStatus();

// Background USD/NGN monitor: AbokiRate every 5s, Aboki Forex API when keyed.
void import("./lib/fx-monitor.server")
  .then((m) => m.ensureFxMonitorStarted())
  .catch((e) => console.error("[fx-monitor] could not start", e?.message ?? e));

// Background supplier status sync for open orders. This keeps order statuses
// current even when the database cron timer cannot reach the site.
void import("./lib/order-status-sync.server")
  .then((m) => m.ensureOrderStatusSyncStarted())
  .catch((e) => console.error("[order-sync] could not start", e?.message ?? e));

const OFFICIAL_ORIGIN = "https://auraboost.online";
const OFFICIAL_HOST = "auraboost.online";
const DEFAULT_ADMIN_HOST = "admin.auraboost.online";
// The admin website can use a separate hostname on the same service, backend and database.
// The main website also serves /control-panel, so the panel works without extra DNS.
// ADMIN_HOSTNAMES can be set in the host's environment if the address changes.
const ADMIN_HOSTNAMES = new Set(
  [DEFAULT_ADMIN_HOST, ...String(process.env.ADMIN_HOSTNAMES || "").split(",")]
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean),
);
// The www host and the service's old Render subdomain are permanent redirects
// to the official apex domain. Paths and query strings are preserved.
const REDIRECT_HOSTS = new Set(["www.auraboost.online", "auraboost.onrender.com"]);

// Paths that must keep working on both the customer website and the admin website.
function isSharedPath(pathname: string): boolean {
  return (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_serverFn") ||
    pathname.startsWith("/assets/") ||
    pathname.startsWith("/favicon") ||
    pathname === "/site.webmanifest" ||
    pathname === "/robots.txt" ||
    pathname === "/og-image.png" ||
    /\.(?:ico|png|jpe?g|svg|webp|css|js|mjs|map|txt|xml|webmanifest)$/i.test(pathname)
  );
}

function isAdminHost(hostname: string): boolean {
  return ADMIN_HOSTNAMES.has(hostname);
}

// On the dedicated admin hostname, open the admin panel and never show the customer site.
function adminHostRedirect(request: Request, hostname: string): Response | null {
  if (!isAdminHost(hostname)) return null;
  const method = request.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD") return null;
  const url = new URL(request.url);
  const pathname = url.pathname || "/";
  if (pathname === "/") return new Response(null, { status: 302, headers: { Location: "/control-panel" } });
  if (pathname.startsWith("/control-panel")) return null;
  if (isSharedPath(pathname)) return null;
  return new Response(null, { status: 302, headers: { Location: "/control-panel" } });
}

// The control panel is served on the main website too. The old /admin path
// opens it on the same host instead of redirecting to the optional admin domain.
function customerHostRedirect(request: Request, hostname: string): Response | null {
  if (isAdminHost(hostname)) return null;
  if (hostname !== OFFICIAL_HOST && hostname !== "www.auraboost.online") return null;
  const method = request.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD") return null;
  const url = new URL(request.url);
  const pathname = url.pathname || "/";
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return new Response(null, {
      status: 301,
      headers: { Location: `/control-panel${url.search}` },
    });
  }
  return null;
}

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

function requestHostname(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-host");
  const raw =
    forwarded?.split(",")[0]?.trim() || request.headers.get("host") || new URL(request.url).host;
  return raw.replace(/:\d+$/, "").toLowerCase();
}

function isSecureRequest(request: Request, hostname: string): boolean {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedProto) return forwardedProto.split(",")[0]?.trim().toLowerCase() === "https";
  if (hostname === OFFICIAL_HOST || isAdminHost(hostname) || REDIRECT_HOSTS.has(hostname)) return true;
  return new URL(request.url).protocol === "https:";
}

function permanentHostRedirect(request: Request, hostname: string): Response | null {
  const method = request.method.toUpperCase();
  // Only safe, read-only requests redirect. API POSTs and webhooks are left
  // alone so payment and supplier callbacks keep working during the migration.
  if ((method !== "GET" && method !== "HEAD") || !REDIRECT_HOSTS.has(hostname)) return null;

  const source = new URL(request.url);
  const target = new URL(OFFICIAL_ORIGIN);
  target.pathname = source.pathname || "/";
  target.search = source.search;
  return new Response(null, {
    status: 301,
    headers: { Location: target.toString() },
  });
}

function withSecurityHeaders(response: Response, request: Request, hostname: string): Response {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(name)) headers.set(name, value);
  }
  if (isSecureRequest(request, hostname) && !headers.has("Strict-Transport-Security")) {
    headers.set("Strict-Transport-Security", "max-age=31536000");
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!body.includes('"unhandled":true') || !body.includes('"message":"HTTPError"')) {
    return response;
  }

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    const hostname = requestHostname(request);
    const redirect =
      adminHostRedirect(request, hostname) ??
      customerHostRedirect(request, hostname) ??
      permanentHostRedirect(request, hostname);
    if (redirect) return withSecurityHeaders(redirect, request, hostname);

    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      const normalized = await normalizeCatastrophicSsrResponse(response);
      return withSecurityHeaders(normalized, request, hostname);
    } catch (error) {
      console.error(error);
      const errorPage = new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
      return withSecurityHeaders(errorPage, request, hostname);
    }
  },
};
