import { createFileRoute } from "@tanstack/react-router";

type ContactPayload = {
  name?: unknown;
  email?: unknown;
  subject?: unknown;
  message?: unknown;
  orderReference?: unknown;
  company?: unknown;
};

const MAX_PER_WINDOW = 5;
const WINDOW_MS = 10 * 60 * 1000;
const hits = new Map<string, number[]>();

function allow(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(ip, recent);
    return false;
  }
  recent.push(now);
  hits.set(ip, recent);
  return true;
}

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const Route = createFileRoute("/api/contact")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const json = (body: unknown, status: number) =>
          Response.json(body, { status, headers: { "cache-control": "no-store" } });

        const ip =
          request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
          request.headers.get("x-real-ip") ||
          "unknown";

        if (!allow(ip)) {
          return json(
            { ok: false, error: "Too many messages from this connection. Please try again in a few minutes." },
            429,
          );
        }

        let payload: ContactPayload;
        try {
          payload = (await request.json()) as ContactPayload;
        } catch {
          return json({ ok: false, error: "Could not read that message. Please try again." }, 400);
        }

        // Honeypot: real people never fill a hidden field.
        if (clean(payload.company, 50)) {
          return json({ ok: true, reference: "AB-000000" }, 200);
        }

        const name = clean(payload.name, 120);
        const email = clean(payload.email, 254).toLowerCase();
        const subject = clean(payload.subject, 160) || "General enquiry";
        const message = clean(payload.message, 4000);
        const orderReference = clean(payload.orderReference, 60) || null;

        const errors: Record<string, string> = {};
        if (name.length < 2) errors.name = "Please tell us your name.";
        if (!EMAIL_RE.test(email)) errors.email = "Enter a valid email address.";
        if (message.length < 20) errors.message = "Please add a little more detail (at least 20 characters).";
        if (Object.keys(errors).length) return json({ ok: false, errors }, 400);

        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          // `contact_messages` exists in the database but is missing from the
          // generated Supabase types, so the client is narrowed for this one
          // table (regenerate `types.ts` when the schema is next pulled).
          type ContactRow = { id: string; created_at: string };
          const messages = supabaseAdmin as unknown as {
            from(table: "contact_messages"): {
              insert(row: {
                name: string;
                email: string;
                subject: string;
                message: string;
                order_reference: string | null;
              }): {
                select(columns: "id, created_at"): {
                  single(): Promise<{ data: ContactRow; error: { message: string } | null }>;
                };
              };
            };
          };
          const { data, error } = await messages
            .from("contact_messages")
            .insert({ name, email, subject, message, order_reference: orderReference })
            .select("id, created_at")
            .single();

          if (error) {
            console.error("[contact] insert failed:", error.message);
            return json(
              {
                ok: false,
                error:
                  "We could not record your message just now. Please try again shortly, or email us if the address is published on the contact page.",
              },
              503,
            );
          }

          const reference = `AB-${String(data.id).replace(/-/g, "").slice(0, 6).toUpperCase()}`;
          return json({ ok: true, reference, receivedAt: data.created_at }, 200);
        } catch (error) {
          console.error("[contact] unexpected failure", error);
          return json({ ok: false, error: "Something went wrong on our side. Please try again." }, 500);
        }
      },
    },
  },
});
