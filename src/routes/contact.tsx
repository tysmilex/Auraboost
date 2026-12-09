import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  Mail, Phone, MapPin, Clock, MessageCircle, CheckCircle2, Loader2, AlertTriangle,
  LifeBuoy, ArrowRight, ShieldCheck,
} from "lucide-react";
import { PageHero, PublicLayout } from "@/components/site/PublicLayout";
import {
  businessDefaults,
  isConfigured,
  mailtoLink,
  site,
  telLink,
  whatsappLink,
} from "@/config/site";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact AuraBoost | Support and enquiries" },
      {
        name: "description",
        content:
          "Contact AuraBoost support with a question about your account, an order or funding. Messages are recorded and answered in writing.",
      },
      { property: "og:title", content: "Contact AuraBoost" },
      { property: "og:description", content: "Reach AuraBoost support about accounts, orders and payments." },
      { property: "og:type", content: "website" },
    ],
  }),
  component: ContactPage,
});

const SUBJECTS = [
  "General enquiry",
  "Account or sign-in problem",
  "Question about an order",
  "Payment or wallet issue",
  "Refund request",
  "Report a problem",
  "Partnership or reseller enquiry",
];

type Errors = Record<string, string>;

function ContactPage() {
  const business = businessDefaults;
  const [form, setForm] = useState({
    name: "",
    email: "",
    subject: SUBJECTS[0],
    orderReference: "",
    message: "",
    company: "",
  });
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const [reference, setReference] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const email = mailtoLink(business.email);
  const tel = telLink(business.phone);
  const wa = whatsappLink(business.whatsapp);

  function update(field: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: "" }));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const next: Errors = {};
    if (form.name.trim().length < 2) next.name = "Please tell us your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) next.email = "Enter a valid email address.";
    if (form.message.trim().length < 20) next.message = "Please add at least 20 characters so we can help.";
    setErrors(next);
    if (Object.keys(next).length) return;

    setState("sending");
    setFailure(null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        reference?: string;
        error?: string;
        errors?: Errors;
      };
      if (!res.ok || !data.ok) {
        if (data.errors) setErrors(data.errors);
        setFailure(data.error ?? "We could not send that message. Please try again.");
        setState("failed");
        return;
      }
      setReference(data.reference ?? null);
      setState("sent");
      setForm({ name: "", email: "", subject: SUBJECTS[0], orderReference: "", message: "", company: "" });
    } catch {
      setFailure("We could not reach the server. Check your connection and try again.");
      setState("failed");
    }
  }

  return (
    <PublicLayout business={business}>
      <PageHero
        eyebrow="Contact"
        title="Talk to AuraBoost support"
        intro="Send a message about your account, an order, a payment or anything else. Every enquiry is stored with a reference so the conversation can be followed up. We do not use a fake “agent online” indicator."
      />

      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_22rem] lg:px-8">
        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8">
          {state === "sent" ? (
            <div className="text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-7 w-7" />
              </span>
              <h2 className="mt-4 font-display text-2xl font-extrabold">Message received</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                Your message is in the support queue. Keep the reference below, because quoting it makes any
                follow-up faster.
              </p>
              {reference && (
                <p className="mx-auto mt-5 inline-block rounded-xl border border-border bg-muted px-4 py-2 font-mono text-sm font-bold tracking-wider">
                  {reference}
                </p>
              )}
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button type="button" onClick={() => { setState("idle"); setReference(null); }} className="btn-secondary">
                  Send another message
                </button>
                <Link to="/faq" className="btn-primary">
                  Browse the help centre <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          ) : (
            <>
              <h2 className="font-display text-2xl font-extrabold">Send a message</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Fields marked with * are required. Never include passwords, one-time codes or full card
                numbers.
              </p>

              {state === "failed" && failure && (
                <div className="mt-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{failure}</span>
                </div>
              )}

              <form onSubmit={onSubmit} className="mt-6 space-y-5" noValidate>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Your name *" error={errors.name}>
                    <input
                      value={form.name}
                      onChange={(e) => update("name", e.target.value)}
                      autoComplete="name"
                      className={inputClass(errors.name)}
                      placeholder="How should we address you?"
                    />
                  </Field>
                  <Field label="Email address *" error={errors.email}>
                    <input
                      value={form.email}
                      onChange={(e) => update("email", e.target.value)}
                      type="email"
                      autoComplete="email"
                      className={inputClass(errors.email)}
                      placeholder="you@example.com"
                    />
                  </Field>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="What is this about?">
                    <select
                      value={form.subject}
                      onChange={(e) => update("subject", e.target.value)}
                      className={inputClass()}
                    >
                      {SUBJECTS.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Order reference (optional)">
                    <input
                      value={form.orderReference}
                      onChange={(e) => update("orderReference", e.target.value)}
                      className={inputClass()}
                      placeholder="the reference shown on your order"
                    />
                  </Field>
                </div>

                <Field label="Message *" error={errors.message}>
                  <textarea
                    value={form.message}
                    onChange={(e) => update("message", e.target.value)}
                    rows={6}
                    className={inputClass(errors.message)}
                    placeholder="Tell us what happened, what you expected, and anything you have already tried."
                  />
                </Field>

                <div className="hidden" aria-hidden="true">
                  <label>
                    Company
                    <input
                      tabIndex={-1}
                      autoComplete="off"
                      value={form.company}
                      onChange={(e) => update("company", e.target.value)}
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button type="submit" disabled={state === "sending"} className="btn-primary disabled:opacity-60">
                    {state === "sending" ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Sending…
                      </>
                    ) : (
                      <>
                        Send message <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                  <span className="text-xs text-muted-foreground">
                    Your message is stored so it can be answered and tracked.
                  </span>
                </div>
              </form>
            </>
          )}
        </div>

        <aside className="space-y-4">
          <div className="rounded-3xl border border-border bg-card p-5">
            <h2 className="font-display text-lg font-bold">Other ways to reach us</h2>
            <ul className="mt-4 space-y-3 text-sm">
              {wa ? (
                <li>
                  <a href={wa} target="_blank" rel="noreferrer noopener" className="flex items-start gap-3 rounded-xl border border-border p-3 transition hover:border-[#a78bfa]">
                    <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#25D366]" />
                    <span>
                      <span className="block font-semibold">WhatsApp</span>
                      <span className="text-xs text-muted-foreground">Chat with the support team</span>
                    </span>
                  </a>
                </li>
              ) : null}
              {email ? (
                <li>
                  <a href={email} className="flex items-start gap-3 rounded-xl border border-border p-3 transition hover:border-[#a78bfa]">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>
                      <span className="block font-semibold">{business.email}</span>
                      <span className="text-xs text-muted-foreground">Support email</span>
                    </span>
                  </a>
                </li>
              ) : null}
              {tel ? (
                <li>
                  <a href={tel} className="flex items-start gap-3 rounded-xl border border-border p-3 transition hover:border-[#a78bfa]">
                    <Phone className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>
                      <span className="block font-semibold">{business.phone}</span>
                      <span className="text-xs text-muted-foreground">Customer support line</span>
                    </span>
                  </a>
                </li>
              ) : null}

              {!wa && !email && !tel && (
                <li className="rounded-xl border border-dashed border-[#c4b5fd] bg-white p-3 text-xs leading-5 text-muted-foreground">
                  Phone, WhatsApp and email details are still being confirmed, so they are not shown
                  here rather than displaying placeholder numbers. The form on this page is live and
                  reaches the support inbox today.
                </li>
              )}
            </ul>
          </div>

          <div className="rounded-3xl border border-border bg-card p-5">
            <h2 className="font-display text-lg font-bold">Support information</h2>
            <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
              <li className="flex items-start gap-2">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>
                  {isConfigured(business.hours)
                    ? business.hours
                    : "Operating hours are being confirmed. Messages sent outside them are still recorded and answered when the team is next available."}
                </span>
              </li>
              {isConfigured(business.address) ? (
                <li className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>{business.address}</span>
                </li>
              ) : (
                <li className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>Business location is being finalised and will be published here.</span>
                </li>
              )}
              <li className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>{site.supportNote}</span>
              </li>
            </ul>
          </div>

          <div className="rounded-3xl border border-border bg-primary-light p-5">
            <LifeBuoy className="h-5 w-5 text-primary-dark" />
            <h2 className="mt-2 font-display text-lg font-bold">Order-specific issue?</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              Open a support request from the order in your account so the reference and history are
              attached automatically.
            </p>
            <Link to="/auth" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-dark">
              Sign in to your account <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </aside>
      </section>
    </PublicLayout>
  );
}

function inputClass(error?: string) {
  return `w-full rounded-xl border bg-white px-4 py-3 text-sm outline-none transition focus:ring-2 ${
    error
      ? "border-red-300 focus:border-red-400 focus:ring-red-100"
      : "border-border focus:border-[#a78bfa] focus:ring-[#ddd6fe]"
  }`;
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      {children}
      {error && <span className="mt-1 block text-xs font-medium text-red-600">{error}</span>}
    </label>
  );
}
