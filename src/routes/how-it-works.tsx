import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  LifeBuoy,
  Link2,
  Search,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { PageHero, PublicLayout } from "@/components/site/PublicLayout";
import { breadcrumbSchema, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/how-it-works")({
  head: () =>
    seoHead({
      title: "How AuraBoost Works | Account, Wallet, Orders and Support",
      description:
        "Learn how AuraBoost works: create an account, choose a social media service, place an order from your wallet balance, track progress and contact support.",
      path: "/how-it-works",
      graph: [
        breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "How it works", path: "/how-it-works" },
        ]),
      ],
    }),
  component: HowItWorksPage,
});

const STEPS = [
  {
    icon: UserPlus,
    title: "Create your AuraBoost account",
    body: "Open the sign-up page and create an account with Google or with your email address and a password. If you sign up by email, confirm your address with the code or link sent to your inbox.",
    points: [
      "Use an email address you control.",
      "Keep your password private and do not reuse it on other sites.",
      "Your dashboard, wallet and order history belong to this one account.",
    ],
  },
  {
    icon: Search,
    title: "Choose a service",
    body: "Browse the live services on the home page, or open New Order after you sign in. Pick the social platform and service that match your goal.",
    points: [
      "Check the price per 1,000 and the minimum and maximum quantity.",
      "Read the description for the link type the service needs.",
      "Check refill terms, delivery information and limits shown on the listing.",
    ],
  },
  {
    icon: CreditCard,
    title: "Check your wallet balance",
    body: "Orders are paid from your AuraBoost wallet balance. Wallet shows your balance and every transaction. Self-serve funding is paused until payment setup is complete, and the page says so clearly.",
    points: [
      "Wallet shows the real balance; it never shows a payment method that is switched off.",
      "To add funds while funding is paused, open a support ticket for the current instructions.",
      "Your balance and every wallet transaction appear under Wallet.",
    ],
  },
  {
    icon: Link2,
    title: "Place your order",
    body: "Open New order, choose the platform and service, paste the public link the listing asks for, and enter a quantity within the displayed limits. Review the total before you confirm.",
    points: [
      "AuraBoost works from public profile, post, video or channel links.",
      "Never share a social media password or two-step code.",
      "The total is deducted from your wallet when you confirm the order.",
    ],
  },
  {
    icon: ClipboardList,
    title: "Track your order",
    body: "Open Orders to see every order, its quantity, charge and current status. Open an order to view its full detail. Statuses move from pending to processing to completed when delivery finishes.",
    points: [
      "Pending means the order was accepted and is waiting to start.",
      "Processing means delivery has started.",
      "Completed means delivery finished. Cancelled and Refunded show orders that could not continue.",
    ],
  },
  {
    icon: LifeBuoy,
    title: "Get support if you need it",
    body: "For a question about a specific order, open a support request from that order so the reference and history stay together. For a general or account question, use the contact form or the support area in your account.",
    points: [
      "Keep your order reference and payment reference ready.",
      "Do not send passwords, one-time codes or full card numbers.",
      "Support replies stay in your account so you can follow the conversation.",
    ],
  },
];

const NEEDS = [
  "An AuraBoost account and a funded wallet balance.",
  "The public link to the profile, post, video or channel you want to promote.",
  "A quantity inside the minimum and maximum shown on the service listing.",
  "A few minutes to read the service description and limits before you confirm.",
];

function HowItWorksPage() {
  return (
    <PublicLayout>
      <PageHero
        eyebrow="How it works"
        title="How AuraBoost works"
        intro="AuraBoost is a self-service social media marketing (SMM) panel. One account holds your wallet, orders and support history. This page explains the full customer journey, from sign-up to order tracking."
      >
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link to="/auth" className="btn-primary px-6 py-3.5">
            Create an account
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link to="/faq" className="btn-secondary px-6 py-3.5">
            Read the help centre
          </Link>
        </div>
      </PageHero>

      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-charcoal sm:text-3xl">
            Six steps from sign-up to support
          </h2>
          <p className="mt-4 text-[16px] leading-8 text-slate">
            Everything happens inside your AuraBoost account. You choose the service, see the price
            before you confirm, pay from your wallet and follow the order status.
          </p>
        </div>

        <ol className="mt-10 grid gap-4 md:grid-cols-2">
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            return (
              <li key={step.title} className="rounded-2xl border border-border bg-card p-6">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-light text-primary-dark">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-xs font-bold uppercase tracking-[0.16em] text-primary-dark">
                    Step {index + 1}
                  </span>
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-charcoal">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate">{step.body}</p>
                <ul className="mt-4 space-y-2">
                  {step.points.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2 text-sm leading-6 text-muted-foreground"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>

        <div className="mt-12 grid gap-4 md:grid-cols-2">
          <section className="rounded-2xl border border-border bg-white p-6">
            <h2 className="font-display text-xl font-bold text-charcoal">
              What you need before you order
            </h2>
            <ul className="mt-4 space-y-3">
              {NEEDS.map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm leading-6 text-slate">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-border bg-[#faf9ff] p-6">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              <h2 className="font-display text-xl font-bold text-charcoal">Important limits</h2>
            </div>
            <ul className="mt-4 space-y-3 text-sm leading-6 text-slate">
              <li>AuraBoost does not guarantee sales, virality or permanent growth.</li>
              <li>Delivery depends on the service chosen and on the social platform.</li>
              <li>Orders sent to a private, deleted or incorrect link may not be recoverable.</li>
              <li>
                Services can change or become unavailable when a provider or platform changes.
              </li>
              <li>
                Read the{" "}
                <Link to="/refund-policy" className="font-semibold text-primary-dark underline">
                  Refund &amp; Cancellation Policy
                </Link>{" "}
                and{" "}
                <Link to="/terms-of-service" className="font-semibold text-primary-dark underline">
                  Terms of Service
                </Link>{" "}
                before you order.
              </li>
            </ul>
          </section>
        </div>

        <section className="mt-12 rounded-3xl border border-border bg-primary-light p-6 sm:p-8">
          <h2 className="font-display text-xl font-bold text-charcoal">
            Explore AuraBoost services
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate">
            The live catalogue in your account is always the accurate list of services and prices.
            These pages explain the most requested service types:
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {[
              { to: "/smm-panel", label: "SMM panel" },
              { to: "/buy-instagram-followers", label: "Instagram followers" },
              { to: "/buy-instagram-likes", label: "Instagram likes" },
              { to: "/buy-tiktok-followers", label: "TikTok followers" },
              { to: "/buy-youtube-views", label: "YouTube views" },
              { to: "/social-media-marketing-services", label: "Social media marketing services" },
            ].map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="btn-secondary bg-white px-4 py-2.5 text-sm"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-12 flex flex-col items-center gap-3 rounded-3xl border border-border bg-white p-6 text-center sm:flex-row sm:justify-between sm:text-left">
          <div>
            <h2 className="font-display text-xl font-bold text-charcoal">Still have a question?</h2>
            <p className="mt-1 text-sm leading-6 text-slate">
              Send a message to support or read the answers customers ask most.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <Link to="/contact" className="btn-primary">
              Contact support
            </Link>
            <Link to="/support" className="btn-secondary">
              Help topics
            </Link>
          </div>
        </section>
      </section>
    </PublicLayout>
  );
}
