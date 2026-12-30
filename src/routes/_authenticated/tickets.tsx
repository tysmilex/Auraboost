import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  LifeBuoy,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Ticket as TicketIcon,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  TICKET_CATEGORIES,
  createTicket,
  getMyTicket,
  listMyTickets,
  replyToTicket,
  type SupportTicket,
  type TicketStatus,
} from "@/lib/support/tickets.functions";

export const Route = createFileRoute("/_authenticated/tickets")({
  head: () => ({ meta: [{ title: "Support tickets | AuraBoost" }] }),
  validateSearch: (search: Record<string, unknown>): { order?: string } =>
    typeof search.order === "string" ? { order: search.order } : {},
  component: TicketsPage,
});

const STATUS_STYLE: Record<TicketStatus, string> = {
  open: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200",
  answered: "border-primary/30 bg-primary-light text-primary-dark dark:border-primary/40 dark:bg-primary-light dark:text-primary-dark",
  closed: "border-border bg-secondary text-muted-foreground",
};

const STATUS_LABEL: Record<TicketStatus, string> = {
  open: "Open",
  answered: "Answered",
  closed: "Closed",
};

function categoryLabel(value: string) {
  return TICKET_CATEGORIES.find((item) => item.value === value)?.label ?? value;
}

function formatDate(value: string) {
  return new Date(value).toLocaleString([], {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function TicketsPage() {
  const { user } = Route.useRouteContext();
  const search = Route.useSearch();
  const qc = useQueryClient();
  const listFn = useServerFn(listMyTickets);
  const getFn = useServerFn(getMyTicket);
  const createFn = useServerFn(createTicket);
  const replyFn = useServerFn(replyToTicket);

  const [composing, setComposing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [category, setCategory] = useState<string>("order");
  const [subject, setSubject] = useState("");
  const [orderId, setOrderId] = useState(search.order ?? "");
  const [message, setMessage] = useState("");
  const [reply, setReply] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [replyError, setReplyError] = useState<string | null>(null);

  const ticketsQuery = useQuery({
    queryKey: ["support-tickets", user.id],
    queryFn: () => listFn({}),
  });

  const threadQuery = useQuery({
    queryKey: ["support-ticket", user.id, selectedId],
    queryFn: () => getFn({ data: { ticketId: selectedId as string } }),
    enabled: Boolean(selectedId),
  });

  // Opening a ticket from an order link skips the picker.
  useEffect(() => {
    if (!search.order) return;
    setOrderId(search.order);
    setComposing(true);
    setSelectedId(null);
  }, [search.order]);

  const tickets = ticketsQuery.data?.tickets ?? [];
  const openCount = useMemo(() => tickets.filter((t) => t.status !== "closed").length, [tickets]);

  const createMutation = useMutation({
    mutationFn: () =>
      createFn({
        data: {
          category,
          subject: subject.trim(),
          orderId: orderId.trim(),
          message: message.trim(),
        },
      }),
    onSuccess: (result) => {
      toast.success(`Ticket ${result.ticket.reference} opened. We will reply in the thread.`);
      setSubject("");
      setOrderId("");
      setMessage("");
      setFormError(null);
      setComposing(false);
      setSelectedId(result.ticket.id);
      qc.invalidateQueries({ queryKey: ["support-tickets", user.id] });
    },
    onError: (error: any) => {
      const text = error?.message ?? "Could not open your ticket. Please try again.";
      setFormError(text);
      toast.error(text);
    },
  });

  const replyMutation = useMutation({
    mutationFn: () => replyFn({ data: { ticketId: selectedId as string, message: reply.trim() } }),
    onSuccess: () => {
      setReply("");
      setReplyError(null);
      toast.success("Reply sent.");
      qc.invalidateQueries({ queryKey: ["support-ticket", user.id, selectedId] });
      qc.invalidateQueries({ queryKey: ["support-tickets", user.id] });
    },
    onError: (error: any) => {
      const text = error?.message ?? "Could not send your reply. Please try again.";
      setReplyError(text);
      toast.error(text);
    },
  });

  const thread = threadQuery.data?.ticket ?? null;
  const showCompose =
    composing || (!selectedId && !thread && tickets.length === 0 && !ticketsQuery.isLoading);

  function submitTicket(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (subject.trim().length < 3) return setFormError("Add a short subject (at least 3 characters).");
    if (message.trim().length < 10) return setFormError("Describe the issue in at least 10 characters.");
    createMutation.mutate();
  }

  function submitReply(event: React.FormEvent) {
    event.preventDefault();
    setReplyError(null);
    if (reply.trim().length < 1) return setReplyError("Write a reply first.");
    replyMutation.mutate();
  }

  return (
    <div className="space-y-5 animate-float-up">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary-dark">Support</p>
          <h1 className="mt-1 text-2xl font-black sm:text-3xl">Support tickets</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Open a ticket for an order, payment, account or service question. Every reply stays in the same thread on
            your account.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/contact" className="btn-secondary h-10 px-3.5 text-sm">
            Contact form
          </Link>
          <button
            type="button"
            onClick={() => {
              setComposing(true);
              setSelectedId(null);
            }}
            className="btn-primary h-10 px-3.5 text-sm"
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> New ticket
          </button>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
        {/* Ticket list */}
        <section className="rounded-2xl border border-border bg-card" aria-label="Your tickets">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <h2 className="text-sm font-bold">Your tickets</h2>
            <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-muted-foreground tabular-nums">
              {openCount} open
            </span>
          </div>

          {ticketsQuery.isLoading ? (
            <div className="grid place-items-center p-8 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            </div>
          ) : ticketsQuery.isError ? (
            <div role="alert" className="space-y-3 p-4 text-sm">
              <p className="font-semibold text-foreground">Tickets could not load.</p>
              <p className="text-muted-foreground">{ticketsQuery.error?.message ?? "Try again in a moment."}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => ticketsQuery.refetch()}
                  className="btn-secondary h-10 px-3 text-sm"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" /> Retry
                </button>
                <Link to="/contact" className="btn-secondary h-10 px-3 text-sm">
                  Use the contact form
                </Link>
              </div>
            </div>
          ) : tickets.length === 0 ? (
            <div className="p-5 text-center">
              <LifeBuoy className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold">No tickets yet.</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Start a ticket above and we will answer it in writing.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {tickets.map((ticket) => {
                const active = ticket.id === selectedId;
                return (
                  <li key={ticket.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(ticket.id);
                        setComposing(false);
                      }}
                      className={`flex w-full flex-col gap-1.5 px-4 py-3 text-left transition-colors ${
                        active ? "bg-primary-light" : "hover:bg-secondary/60"
                      }`}
                    >
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-foreground">{ticket.reference}</span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${STATUS_STYLE[ticket.status]}`}
                        >
                          {STATUS_LABEL[ticket.status]}
                        </span>
                      </span>
                      <span className="break-words text-sm font-semibold leading-snug text-foreground">
                        {ticket.subject}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {categoryLabel(ticket.category)} · Updated {formatDate(ticket.updated_at)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Compose or thread */}
        <section className="min-w-0 rounded-2xl border border-border bg-card" aria-label="Ticket details">
          {showCompose ? (
            <form onSubmit={submitTicket} className="space-y-4 p-4 sm:p-5" noValidate>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">Open a new ticket</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Give us enough detail to find the issue quickly. Never include passwords or one-time codes.
                  </p>
                </div>
                {tickets.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setComposing(false)}
                    aria-label="Close new ticket form"
                    className="tap-target grid shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-secondary"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              {formError && (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
                  {formError}
                </p>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Category
                  </span>
                  <select
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    className="h-11 w-full rounded-xl border border-input bg-background px-3 text-base sm:text-sm"
                  >
                    {TICKET_CATEGORIES.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Order ID (optional)
                  </span>
                  <input
                    value={orderId}
                    onChange={(event) => setOrderId(event.target.value)}
                    maxLength={40}
                    placeholder="Paste the order ID if this is about an order"
                    className="h-11 w-full rounded-xl border border-input bg-background px-3 text-base sm:text-sm"
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Subject
                </span>
                <input
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  maxLength={160}
                  placeholder="Example: Order #123456 has not started"
                  className="h-11 w-full rounded-xl border border-input bg-background px-3 text-base sm:text-sm"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Message
                </span>
                <textarea
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  rows={7}
                  maxLength={5000}
                  placeholder="Tell us what happened, the order or link involved, and what you expected."
                  className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-base sm:text-sm"
                />
                <span className="mt-1 block text-right text-[11px] text-muted-foreground tabular-nums">
                  {message.length.toLocaleString()} / 5,000
                </span>
              </label>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="btn-primary h-11 px-5 text-sm disabled:opacity-60"
                >
                  {createMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <TicketIcon className="h-4 w-4" aria-hidden="true" />
                  )}
                  Open ticket
                </button>
                <span className="text-xs text-muted-foreground">
                  Replies arrive in this thread. You can also use the{" "}
                  <Link to="/contact" className="font-semibold text-primary-dark underline">
                    contact form
                  </Link>
                  .
                </span>
              </div>
            </form>
          ) : (
            <div className="flex min-h-[24rem] flex-col">
              <div className="flex flex-col gap-2 border-b border-border p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground lg:hidden"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> All tickets
                  </button>
                  {threadQuery.isLoading ? (
                    <p className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading ticket…
                    </p>
                  ) : thread ? (
                    <>
                      <p className="font-mono text-[11px] font-bold text-primary-dark">{thread.reference}</p>
                      <h2 className="mt-0.5 break-words text-lg font-bold leading-snug">{thread.subject}</h2>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                        <span>{categoryLabel(thread.category)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" aria-hidden="true" /> Opened {formatDate(thread.created_at)}
                        </span>
                      </p>
                      {thread.order_id && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Order reference: <span className="font-mono font-semibold text-foreground">{thread.order_id}</span>
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">Choose a ticket from the list.</p>
                  )}
                </div>
                {thread && (
                  <span
                    className={`w-fit shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold ${STATUS_STYLE[thread.status]}`}
                  >
                    {STATUS_LABEL[thread.status]}
                  </span>
                )}
              </div>

              {threadQuery.isError ? (
                <div role="alert" className="space-y-3 p-4 text-sm">
                  <p className="font-semibold">This ticket could not load.</p>
                  <p className="text-muted-foreground">{threadQuery.error?.message ?? "Try again in a moment."}</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => threadQuery.refetch()} className="btn-secondary h-10 px-3 text-sm">
                      <RefreshCw className="h-4 w-4" aria-hidden="true" /> Retry
                    </button>
                    <Link to="/contact" className="btn-secondary h-10 px-3 text-sm">
                      Use the contact form
                    </Link>
                  </div>
                </div>
              ) : threadQuery.isLoading && selectedId ? (
                <div role="status" className="grid flex-1 place-items-center p-8 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading conversation…
                  </span>
                </div>
              ) : thread ? (
                <>
                  <ol className="flex-1 space-y-3 p-4 sm:p-5" aria-label="Ticket messages">
                    {thread.messages.map((item) => {
                      const mine = item.author_role === "customer";
                      return (
                        <li
                          key={item.id}
                          className={`rounded-2xl border p-3.5 ${
                            mine
                              ? "border-border bg-background"
                              : "border-primary-soft bg-primary-light"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                              {mine ? (
                                <MessageSquare className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                              ) : (
                                <ShieldCheck className="h-3.5 w-3.5 text-primary-dark" aria-hidden="true" />
                              )}
                              {mine ? "You" : "AuraBoost support"}
                            </span>
                            <span className="text-[11px] text-muted-foreground">{formatDate(item.created_at)}</span>
                          </div>
                          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                            {item.body}
                          </p>
                        </li>
                      );
                    })}
                    {thread.status === "closed" && (
                      <li className="rounded-xl border border-dashed border-border px-3 py-2.5 text-xs text-muted-foreground">
                        This ticket is closed. Send a reply to reopen it, or open a new ticket for a different issue.
                      </li>
                    )}
                  </ol>

                  <form onSubmit={submitReply} className="space-y-2 border-t border-border p-4 sm:p-5" noValidate>
                    {replyError && (
                      <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
                        {replyError}
                      </p>
                    )}
                    <label htmlFor="ticket-reply" className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Reply
                    </label>
                    <textarea
                      id="ticket-reply"
                      value={reply}
                      onChange={(event) => setReply(event.target.value)}
                      rows={3}
                      maxLength={5000}
                      placeholder="Add more detail or answer a question from support."
                      className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-base sm:text-sm"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">
                        Replies reopen the ticket and keep the full history.
                      </span>
                      <button
                        type="submit"
                        disabled={replyMutation.isPending}
                        className="btn-primary h-11 px-4 text-sm disabled:opacity-60"
                      >
                        {replyMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Send className="h-4 w-4" aria-hidden="true" />
                        )}
                        Send reply
                      </button>
                    </div>
                  </form>
                </>
              ) : (
                <div className="grid flex-1 place-items-center p-8 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Choose a ticket from the list or open a new
                  ticket.
                  </span>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
