import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  TICKET_CATEGORIES,
  validateNewTicket,
  validateTicketReply,
  type SupportTicket,
  type SupportTicketMessage,
  type SupportTicketThread,
  type TicketCategory,
  type TicketStatus,
} from "@/lib/support/ticket-rules";

export { TICKET_CATEGORIES };
export type {
  SupportTicket,
  SupportTicketMessage,
  SupportTicketThread,
  TicketCategory,
  TicketStatus,
};

/**
 * Support tickets.
 *
 * The browser has no table access to support_tickets or
 * support_ticket_messages. Every server function below uses the service client
 * and always filters by the authenticated user id, so one customer can never
 * read or write another customer's ticket.
 */

const TICKET_FIELDS = "id, reference, category, subject, order_id, status, created_at, updated_at";
const MESSAGE_FIELDS = "id, ticket_id, author_role, body, created_at";

function ticketError(error: { message?: string } | null | undefined) {
  const message = String(error?.message ?? "");
  if (/relation .* does not exist|schema cache|could not find the table/i.test(message)) {
    return "Support tickets are not available yet. Please use the contact form while the support database table is being set up.";
  }
  return message || "Something went wrong with your support request. Please try again.";
}

function makeReference() {
  return `TKT-${crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

export const listMyTickets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data, error } = await db
      .from("support_tickets")
      .select(TICKET_FIELDS)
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
      .select(TICKET_FIELDS)
      .eq("id", data.ticketId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (ticketErr) throw new Error(ticketError(ticketErr));
    if (!ticket) throw new Error("This ticket could not be found on your account.");

    const { data: messages, error: msgErr } = await db
      .from("support_ticket_messages")
      .select(MESSAGE_FIELDS)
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
    (d: { category: string; subject: string; orderId?: string; message: string }) =>
      validateNewTicket(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;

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
      .select(TICKET_FIELDS)
      .single();
    if (!row) throw new Error(ticketError(error));
    const inserted = row as SupportTicket;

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
  .inputValidator((d: { ticketId: string; message: string }) => validateTicketReply(d))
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
      .select(MESSAGE_FIELDS)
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
