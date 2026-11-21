import { timingSafeEqual } from "crypto";

/**
 * Protects the background sync endpoints (/api/public/hooks/sync-*).
 *
 * The timer that calls them must send the header:  x-cron-secret: <CRON_SECRET>
 * - If CRON_SECRET is not set on the server, every call is refused (fails closed).
 * - Returns a Response when the call must be REFUSED, or null when it is allowed.
 */
export function rejectUnlessCron(request: Request): Response | null {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) {
    return Response.json({ ok: false, error: "CRON_SECRET is not configured" }, { status: 503 });
  }
  const given = Buffer.from(request.headers.get("x-cron-secret") ?? "");
  const wanted = Buffer.from(secret);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  return null;
}
