import { Link } from "@tanstack/react-router";
import { Clock, Headphones, HelpCircle, LifeBuoy, Mail, ShieldCheck } from "lucide-react";
import { FAQ_CATEGORIES } from "@/content/faq";
import { businessDefaults, site } from "@/config/site";

export function FaqTeaser() {
  const items = [
    FAQ_CATEGORIES[1].items[0],
    FAQ_CATEGORIES[1].items[2],
    FAQ_CATEGORIES[2].items[0],
    FAQ_CATEGORIES[4].items[0],
  ];

  return (
    <section className="border-y border-border bg-secondary py-16 sm:py-24">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-dark">
            Questions
          </span>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-charcoal sm:text-4xl">
            Answers before you sign up
          </h2>
          <p className="mt-4 text-[17px] leading-8 text-slate">
            The help centre covers accounts, orders, payments, refunds and platform questions in
            plain language.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/faq" className="btn-primary">
              <HelpCircle className="h-4 w-4" />
              Open the help centre
            </Link>
            <Link to="/contact" className="btn-secondary">
              <Mail className="h-4 w-4" />
              Contact us
            </Link>
          </div>
        </div>

        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.question} className="rounded-2xl border border-border bg-white p-5">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary-light text-primary-dark">
                  <HelpCircle className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="font-semibold text-charcoal">{item.question}</h3>
                  <p className="mt-1.5 break-words text-sm leading-6 text-slate">{item.answer}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function SupportSection() {
  const cards = [
    {
      icon: Clock,
      title: "Operating hours",
      body:
        businessDefaults.hours ||
        "Being confirmed. Messages are still recorded 24/7 and answered when the team is available.",
    },
    {
      icon: Mail,
      title: "Support inbox",
      body:
        businessDefaults.email ||
        "Reachable through the contact form while the public address is being set up.",
    },
    {
      icon: Headphones,
      title: "Order-specific help",
      body: "Open a support request from the order itself so the reference and history travel with it.",
    },
    {
      icon: ShieldCheck,
      title: "What we never ask for",
      body: "Passwords, two-factor codes or full card details. Report anyone who asks.",
    },
  ];

  return (
    <section className="bg-charcoal py-16 text-white sm:py-20">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
            Support
          </span>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
            Ask a question, get a written answer
          </h2>
          <p className="mt-4 max-w-lg text-[17px] leading-8 text-white/70">
            {site.supportNote} We do not display a fake “agent online” badge. Every message is
            recorded and answered in order of arrival.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/contact" className="btn-primary">
              <Mail className="h-4 w-4" aria-hidden="true" />
              Send a message
            </Link>
            <Link
              to="/tickets"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/20 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              <LifeBuoy className="h-4 w-4" aria-hidden="true" />
              Open a ticket
            </Link>
            <Link
              to="/faq"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/20 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              <LifeBuoy className="h-4 w-4" aria-hidden="true" />
              Read the help centre
            </Link>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.title} className="rounded-2xl border border-white/10 bg-white/5 p-5">
                <Icon className="h-5 w-5 text-primary" />
                <h3 className="mt-3 font-semibold text-white">{card.title}</h3>
                <p className="mt-1 text-sm leading-6 text-white/65">{card.body}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
