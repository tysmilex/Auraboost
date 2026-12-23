import { test } from "node:test";
import assert from "node:assert/strict";
import {
  TICKET_CATEGORIES,
  cleanTicketReference,
  validateNewTicket,
  validateTicketReply,
} from "../src/lib/support/ticket-rules.ts";

const validTicket = {
  category: "order",
  subject: "Order 123456 has not started",
  message: "The order was paid 30 minutes ago and it has not started.",
};

function rejects(input: Record<string, unknown>, pattern: RegExp) {
  assert.throws(() => validateNewTicket(input), pattern);
}

test("every listed ticket category is accepted", () => {
  for (const category of TICKET_CATEGORIES) {
    const result = validateNewTicket({ ...validTicket, category: category.value });
    assert.equal(result.category, category.value);
  }
});

test("a missing or unknown category is refused", () => {
  rejects({ ...validTicket, category: "" }, /Choose a ticket category/);
  rejects({ ...validTicket, category: "billing" }, /Choose a ticket category/);
  rejects({ ...validTicket, category: "ORDER" }, /Choose a ticket category/);
});

test("the subject is trimmed and must be 3 to 160 characters", () => {
  const trimmed = validateNewTicket({ ...validTicket, subject: "  Refund please  " });
  assert.equal(trimmed.subject, "Refund please");
  assert.equal(validateNewTicket({ ...validTicket, subject: "abc" }).subject, "abc");
  assert.equal(validateNewTicket({ ...validTicket, subject: "a".repeat(160) }).subject.length, 160);
  rejects({ ...validTicket, subject: "" }, /at least 3 characters/);
  rejects({ ...validTicket, subject: "   " }, /at least 3 characters/);
  rejects({ ...validTicket, subject: "ab" }, /at least 3 characters/);
  rejects({ ...validTicket, subject: "   ab   " }, /at least 3 characters/);
  rejects({ ...validTicket, subject: "a".repeat(161) }, /160 characters or fewer/);
});

test("the first message is trimmed and must be 10 to 5000 characters", () => {
  const trimmed = validateNewTicket({ ...validTicket, message: "  Please check my order  " });
  assert.equal(trimmed.message, "Please check my order");
  assert.equal(validateNewTicket({ ...validTicket, message: "a".repeat(10) }).message.length, 10);
  assert.equal(validateNewTicket({ ...validTicket, message: "a".repeat(5000) }).message.length, 5000);
  rejects({ ...validTicket, message: "" }, /at least 10 characters/);
  rejects({ ...validTicket, message: "   " }, /at least 10 characters/);
  rejects({ ...validTicket, message: "too short" }, /at least 10 characters/);
  rejects({ ...validTicket, message: "a".repeat(5001) }, /5,000 characters or fewer/);
});

test("the optional order reference keeps only letters, digits and dashes", () => {
  assert.equal(cleanTicketReference("ORD-123 abc/45!#"), "ORD-123abc45");
  assert.equal(cleanTicketReference("x".repeat(60)).length, 40);
  assert.equal(validateNewTicket({ ...validTicket, orderId: "  ORD 123  " }).orderId, "ORD123");
  assert.equal(validateNewTicket({ ...validTicket, orderId: "" }).orderId, "");
  assert.equal(validateNewTicket({ ...validTicket }).orderId, "");
  assert.equal(validateNewTicket({ ...validTicket, orderId: "a".repeat(60) }).orderId.length, 40);
});

test("a ticket reply needs a ticket id and 1 to 5000 trimmed characters", () => {
  const reply = validateTicketReply({ ticketId: "t1", message: "  More detail  " });
  assert.deepEqual(reply, { ticketId: "t1", message: "More detail" });
  assert.equal(validateTicketReply({ ticketId: "t1", message: "x" }).message, "x");
  assert.equal(validateTicketReply({ ticketId: "t1", message: "a".repeat(5000) }).message.length, 5000);
  assert.throws(() => validateTicketReply({ ticketId: "", message: "hello" }), /Choose a ticket first/);
  assert.throws(() => validateTicketReply({ ticketId: "t1", message: "" }), /Write a reply first/);
  assert.throws(() => validateTicketReply({ ticketId: "t1", message: "   " }), /Write a reply first/);
  assert.throws(() => validateTicketReply({ ticketId: "t1", message: "a".repeat(5001) }), /5,000 characters or fewer/);
});
