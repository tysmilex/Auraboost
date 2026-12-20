import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Support tickets.
 *
 * The browser has no table access to support_tickets or
 * support_ticket_messages. Every server function below uses the service client
 * and always filters by the authenticated user id, so one customer can never
 * read or write another customer's ticket.
 */

export const TICKET_CATEGORIES = [
  { value: "order", label: "Order problem" },
  { value: "payment", label: "Payment or wallet" },
  { value: "account", label: "Account or sign-in" },
  { value: "service", label: "Service question" },
  { value: "refund", label: "Refund request" },
  { value: "other", label: "Something else" },
] as const;

export type TicketCategory = (typeof TICKET_CATEGORIES)[number]["value"];
export type TicketStatus = "open" | "answered" | "closed";

export type SupportTicket = {
  id: string;
  reference: string;
  category: TicketCategory;
  subject: string;
  order_id: string | null;
  status: TicketStatus;
  created_at: string;
  updated_at: string;
};

export type SupportTicketMessage = {
  id: string;
  ticket_id: string;
  author_role: "customer" | "support";
  body: string;
  created_at: string;
};

export type SupportTicketThread = SupportTicket & { messages: SupportTicketMessage[] };

const CATEGORY_VALUES = new Set<string>(TICKET_CATEGORIES.map((item) => item.value));

function cleanReference(value: string) {
  return value.replace(/[^A-Za-z0-9-]/g, "").slice(0, 40);
}

function ticketError(error: { message?: string } | null | undefined) {
  const message = String(error?.message ?? "");
  if (/relation .* does not exist|schema cache|could not find the table/i.test(message)) {
    return "Support tickets are not available yet. Please use the contact form while the support database table is being set up.";
  }
  return message || "Something went wrong with your support request. Please try again.";
}

function makeReference() {
  const stamp = Date.now().toString(36).toUpperCase().slice(-5);
  const random = Math.random().toString(36).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3);
  return `TKT-${stamp}${random}`;
}

export const listMyTickets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data, error } = await db
      .from("support_tickets")
      .select("id, reference, category, subject, order_id, status, created_at, updated_at")
      .eq("user_id", context.userId)
      .order("updated_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(ticketError(error));
    return { tickets: (data ?? []) as SupportTicket[] };
  });

export const getMyTicket = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { ticketId: string }) => {
    if (!d?.ticketId) throw new Error("Choose a ticket first.");
    return { ticketId: String(d.ticketId) };
  })
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data: ticket, error: ticketErr } = await db
      .from("support_tickets")
      .select("id, reference, category, subject, order_id, status, created_at, updated_at")
      .eq("id", data.ticketId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (ticketErr) throw new Error(ticketError(ticketErr));
    if (!ticket) throw new Error("This ticket could not be found on your account.");

    const { data: messages, error: msgErr } = await db
      .from("support_ticket_messages")
      .select("id, ticket_id, author_role, body, created_at")
      .eq("ticket_id", ticket.id)
      .order("created_at", { ascending: true });
    if (msgErr) throw new Error(ticketError(msgErr));

    return {
      ticket: {
        ...(ticket as SupportTicket),
        messages: (messages ?? []) as SupportTicketMessage[],
      } as SupportTicketThread,
    };
  });

export const createTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: { category: string; subject: string; orderId?: string; message: string }) => {
      const category = String(d?.category ?? "");
      if (!CATEGORY_VALUES.has(category)) throw new Error("Choose a ticket category.");
      const subject = String(d?.subject ?? "").trim();
      if (subject.length < 3) throw new Error("Add a short subject (at least 3 characters).");
      if (subject.length > 160) throw new Error("Keep the subject to 160 characters or fewer.");
      const message = String(d?.message ?? "").trim();
      if (message.length < 10) throw new Error("Describe the issue in at least 10 characters.");
      if (message.length > 5000) throw new Error("Keep the message to 5,000 characters or fewer.");
      const orderId = d?.orderId ? cleanReference(String(d.orderId)) : "";
      return { category, subject, message, orderId };
    },
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;

    let inserted: SupportTicket | null = null;
    let lastError: any = null;
    for (let attempt = 0; attempt < 3 && !inserted; attempt += 1) {
      const { data: row, error } = await db
        .from("support_tickets")
        .insert({
          user_id: context.userId,
          reference: makeReference(),
          category: data.category,
          subject: data.subject,
          order_id: data.orderId || null,
          status: "open",
        })
        .select("id, reference, category, subject, order_id, status, created_at, updated_at")
        .single();
      if (row) inserted = row as SupportTicket;
      else lastError = error;
    }
    if (!inserted) throw new Error(ticketError(lastError));

    const { error: msgError } = await db.from("support_ticket_messages").insert({
      ticket_id: inserted.id,
      user_id: context.userId,
      author_role: "customer",
      body: data.message,
    });
    if (msgError) {
      // Do not leave an empty ticket behind when the first message fails.
      await db.from("support_tickets").delete().eq("id", inserted.id).eq("user_id", context.userId);
      throw new Error(ticketError(msgError));
    }

    return { ticket: inserted };
  });

export const replyToTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { ticketId: string; message: string }) => {
    const ticketId = String(d?.ticketId ?? "");
    if (!ticketId) throw new Error("Choose a ticket first.");
    const message = String(d?.message ?? "").trim();
    if (message.length < 1) throw new Error("Write a reply first.");
    if (message.length > 5000) throw new Error("Keep the reply to 5,000 characters or fewer.");
    return { ticketId, message };
  })
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;

    const { data: ticket, error: ticketErr } = await db
      .from("support_tickets")
      .select("id, status")
      .eq("id", data.ticketId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (ticketErr) throw new Error(ticketError(ticketErr));
    if (!ticket) throw new Error("This ticket could not be found on your account.");

    const { data: message, error: msgErr } = await db
      .from("support_ticket_messages")
      .insert({
        ticket_id: ticket.id,
        user_id: context.userId,
        author_role: "customer",
        body: data.message,
      })
      .select("id, ticket_id, author_role, body, created_at")
      .single();
    if (msgErr) throw new Error(ticketError(msgErr));

    const now = new Date().toISOString();
    await db
      .from("support_tickets")
      .update({ status: "open", updated_at: now })
      .eq("id", ticket.id)
      .eq("user_id", context.userId);

    return { message: message as SupportTicketMessage };
  });
