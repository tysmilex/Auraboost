/**
 * Support ticket input rules.
 *
 * Pure validation and normalization shared by the ticket server functions and
 * the automated tests. The browser never writes the tables directly; these
 * rules protect the database checks before a query runs.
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

export const SUBJECT_MIN = 3;
export const SUBJECT_MAX = 160;
export const MESSAGE_MIN = 10;
export const MESSAGE_MAX = 5000;
export const REPLY_MAX = 5000;
export const ORDER_REFERENCE_MAX = 40;

export type NewTicketData = {
  category: TicketCategory;
  subject: string;
  message: string;
  orderId: string;
};

export type TicketReplyData = {
  ticketId: string;
  message: string;
};

/** Keep only letters, digits and dashes, and cap the length. */
export function cleanTicketReference(value: string) {
  return value.replace(/[^A-Za-z0-9-]/g, "").slice(0, ORDER_REFERENCE_MAX);
}

export function validateNewTicket(d: {
  category?: unknown;
  subject?: unknown;
  orderId?: unknown;
  message?: unknown;
}): NewTicketData {
  const category = String(d?.category ?? "");
  if (!CATEGORY_VALUES.has(category)) throw new Error("Choose a ticket category.");
  const subject = String(d?.subject ?? "").trim();
  if (subject.length < SUBJECT_MIN) {
    throw new Error(`Add a short subject (at least ${SUBJECT_MIN} characters).`);
  }
  if (subject.length > SUBJECT_MAX) {
    throw new Error(`Keep the subject to ${SUBJECT_MAX} characters or fewer.`);
  }
  const message = String(d?.message ?? "").trim();
  if (message.length < MESSAGE_MIN) {
    throw new Error(`Describe the issue in at least ${MESSAGE_MIN} characters.`);
  }
  if (message.length > MESSAGE_MAX) {
    throw new Error(`Keep the message to ${MESSAGE_MAX.toLocaleString("en-US")} characters or fewer.`);
  }
  const orderId = d?.orderId ? cleanTicketReference(String(d.orderId)) : "";
  return { category: category as TicketCategory, subject, message, orderId };
}

export function validateTicketReply(d: { ticketId?: unknown; message?: unknown }): TicketReplyData {
  const ticketId = String(d?.ticketId ?? "");
  if (!ticketId) throw new Error("Choose a ticket first.");
  const message = String(d?.message ?? "").trim();
  if (message.length < 1) throw new Error("Write a reply first.");
  if (message.length > REPLY_MAX) {
    throw new Error(`Keep the reply to ${REPLY_MAX.toLocaleString("en-US")} characters or fewer.`);
  }
  return { ticketId, message };
}
