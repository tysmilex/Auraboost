import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CheckCircle2, HeartHandshake, Layers, ShieldCheck, Sparkles, Target } from "lucide-react";
import { PageHero, PublicLayout } from "@/components/site/PublicLayout";
import { businessDefaults, site } from "@/config/site";
import { breadcrumbSchema, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/about")({
  head: () =>
    seoHead({
      title: "About AuraBoost | Social Media Marketing Panel",
      description:
        "Learn what AuraBoost is: a social media marketing (SMM) panel for followers, likes and views, built around clear prices, order tracking and honest support.",
      path: "/about",
      graph: [breadcrumbSchema([{ name: "Home", path: "/" }, { name: "About", path: "/about" }])],
    }),
  component: AboutPage,
});

const PRINCIPLES = [
  {
    icon: Target,
    title: "Show the price before the order",
    body: "Every service lists its price per 1,000, its minimum and maximum quantity, and what link it needs. You should never have to guess what an order will cost.",
  },
  {
    icon: Layers,
    title: "Keep everything in one place",
    body: "One account holds your wallet, your orders, your support conversations and your history, on desktop and on a phone.",
  },
  {
    icon: ShieldCheck,
    title: "Never ask for something unsafe",
    body: "AuraBoost works from public links. We do not ask for social media passwords or two-factor codes, and we will never message you asking for them.",
  },
  {
    icon: HeartHandshake,
    title: "Say what is true",
    body: "No invented reviews, no fake live counters, no “24/7” badge when nobody is on shift. If a payment method is switched off, the site says so.",
  },
];

function AboutPage() {
  return (
    <PublicLayout business={businessDefaults}>
      <PageHero
        eyebrow="About"
        title="About AuraBoost: a social media marketing panel"
        intro={`${site.name} is a social media marketing panel: a single account where you choose a service, submit a link and quantity, and follow the order to completion. It is built for creators who want to spend their time making things, not juggling suppliers.`}
      />

      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <div className="space-y-5 text-base leading-8 text-foreground/85">
          <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-charcoal sm:text-3xl">
            What AuraBoost is and who it serves
          </h2>
          <p>
            Most people who need a boost to a post, a profile or a channel do not want a procurement
            process. They want to know what a service costs, whether it fits what they are doing, and
            whether the thing they paid for actually happened. AuraBoost is organised around those
            three questions.
          </p>
          <p>
            The platform brings services for several social networks together and presents them the
            same way: a platform, a service, a price per thousand, a quantity range and the type of
            link required. Orders are charged from a wallet balance, so the total is always visible
            before anything is submitted, and the order history keeps a record of what was bought and
            when.
          </p>
          <p>
            Support is deliberately part of the product rather than an afterthought. A question about a
            specific order can be raised from that order, which keeps the reference and the
            conversation together instead of scattering it across channels.
          </p>
          <p>
            AuraBoost serves creators, small businesses, brands, agencies and resellers. Some want
            to add engagement to their own profiles; others manage several client profiles and need
            one place to order and track the work. You can read{" "}
            <Link to="/how-it-works" className="font-semibold text-primary-dark underline">
              how AuraBoost works
            </Link>
            , compare the{" "}
            <Link to="/smm-panel" className="font-semibold text-primary-dark underline">
              SMM panel guide
            </Link>{" "}
            or see the{" "}
            <Link to="/social-media-marketing-services" className="font-semibold text-primary-dark underline">
              social media marketing services
            </Link>{" "}
            we explain in more detail.
          </p>
          <p>
            What AuraBoost is not: it is not a promise of virality, and it is not a substitute for
            content people want to watch. Services affect counts and engagement; they do not make a
            video interesting. We would rather say that plainly than sell a fantasy.
          </p>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2">
          {PRINCIPLES.map((p) => {
            const Icon = p.icon;
            return (
              <div key={p.title} className="rounded-2xl border border-border bg-card p-6">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary-light text-primary-dark">
                  <Icon className="h-5 w-5" />
                </span>
                <h2 className="mt-4 font-display text-lg font-bold">{p.title}</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{p.body}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-12 rounded-3xl border border-border bg-[#faf9ff] p-6 sm:p-8">
          <h2 className="font-display text-xl font-extrabold">The services you can access</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {[
              "Followers, likes, views and comments across the platforms listed on the home page",
              "Per-1,000 pricing with clear minimum and maximum quantities",
              "Wallet-based ordering with a running transaction history",
              "Order tracking from pending through to completed",
              "Mass ordering for several links at once",
              "Support requests that stay attached to your account and orders",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2 text-sm text-foreground/80">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                {item}
              </li>
            ))}
          </ul>
          <p className="mt-5 text-xs leading-5 text-muted-foreground">
            Availability changes as services are added or withdrawn. The live catalog is always the
            accurate list; this page describes the shape of the platform, not a fixed menu.
          </p>
        </div>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link to="/auth" className="btn-primary">
            <Sparkles className="h-4 w-4" /> Create an account
          </Link>
          <Link to="/contact" className="btn-secondary">
            Ask a question <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-10 rounded-2xl border border-dashed border-[#c4b5fd] bg-white p-5 text-sm text-muted-foreground">
          <p className="font-semibold text-foreground">Business details and privacy</p>
          <p className="mt-1.5 leading-6">
            AuraBoost is the public brand name used for this service. We do not publish the
            operator&apos;s private legal name or residential address. Business registration details,
            if supplied and verified, will appear here and in the footer. They are never invented,
            and we do not claim that AuraBoost is an incorporated company.
          </p>
        </div>
      </section>
    </PublicLayout>
  );
}
