import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BarChart3,
  Headphones,
  Layers,
  ShieldCheck,
  Smartphone,
  Star,
  TrendingUp,
  Zap,
} from "lucide-react";

const STEPS = [
  {
    title: "Create your account",
    body: "Sign up with Google or a verified email address. Your dashboard, wallet and order history are ready immediately.",
  },
  {
    title: "Choose a service",
    body: "Pick a platform and a service from the live catalog. The exact price, minimum and maximum quantity are shown before you commit.",
  },
  {
    title: "Place your order",
    body: "Paste the link the service asks for, set your quantity and confirm. The total is taken from your wallet balance.",
  },
  {
    title: "Track it to completion",
    body: "Follow every order from pending to processing to completed, with the full history kept in your account.",
  },
];

const BENEFITS = [
  {
    icon: Zap,
    title: "Fast, straightforward ordering",
    body: "Choose, paste, confirm. Orders and mass orders run through the same clear form, with the total shown first.",
  },
  {
    icon: TrendingUp,
    title: "Growth you can follow",
    body: "Every order carries a status from pending through to completed, so you always know what is running and what has finished.",
  },
  {
    icon: Layers,
    title: "One dashboard, every platform",
    body: "Instagram, TikTok, YouTube, X, Facebook and more in a single account instead of a folder full of bookmarks.",
  },
  {
    icon: ShieldCheck,
    title: "No passwords, ever",
    body: "Services work from public links only. AuraBoost never asks for your social media password or two-factor codes.",
  },
  {
    icon: BarChart3,
    title: "Prices and limits up front",
    body: "Each service lists its price per 1,000, minimum and maximum quantity, and what kind of link it needs — before you order.",
  },
  {
    icon: Smartphone,
    title: "Built for phones too",
    body: "Order, fund your wallet and check progress from a phone without pinching or scrolling sideways.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-dark">
            How it works
          </span>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-charcoal sm:text-4xl">
            Four steps from sign-up to delivery
          </h2>
          <p className="mt-4 text-[17px] leading-8 text-slate">
            No sales calls and no waiting for a quote. Everything happens inside your account.
          </p>
        </div>

        <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <li key={step.title} className="rounded-2xl border border-border bg-white p-6">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-primary-light text-sm font-semibold text-primary-dark">
                {index + 1}
              </span>
              <h3 className="mt-4 font-display text-base font-semibold text-charcoal">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate">{step.body}</p>
            </li>
          ))}
        </ol>

        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link to="/auth" className="btn-primary px-6 py-3.5">
            Create your account
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link to="/faq" className="btn-secondary px-6 py-3.5">
            Read the help centre
          </Link>
        </div>
      </div>
    </section>
  );
}

export function WhyAuraBoost() {
  return (
    <section id="why" className="border-y border-border bg-secondary py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-dark">
            Why AuraBoost
          </span>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-charcoal sm:text-4xl">
            Simple, clear and dependable
          </h2>
          <p className="mt-4 text-[17px] leading-8 text-slate">
            Every point below maps to something the platform actually does today.
          </p>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {BENEFITS.map((benefit) => {
            const Icon = benefit.icon;
            return (
              <div key={benefit.title} className="rounded-2xl border border-border bg-white p-6">
                <span className="grid h-12 w-12 place-items-center rounded-xl bg-primary-light text-primary">
                  <Icon className="h-6 w-6" />
                </span>
                <h3 className="mt-5 font-display text-lg font-semibold text-charcoal">
                  {benefit.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate">{benefit.body}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function Testimonials() {
  return (
    <section className="bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <span className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-dark">
            Customer stories
          </span>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-charcoal sm:text-4xl">
            Real reviews only
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-[17px] leading-8 text-slate">
            A review is published only when a customer gives us permission to quote them. There are
            no placeholder faces, invented names or made-up star ratings here.
          </p>
        </div>

        <div className="mt-10 rounded-2xl border border-dashed border-primary-soft bg-primary-light p-8 text-center sm:p-12">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-xl bg-white text-primary">
            <Star className="h-7 w-7" />
          </span>
          <h3 className="mt-4 font-display text-lg font-semibold text-charcoal">
            No published reviews yet
          </h3>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate">
            This space is ready for genuine customer feedback. If you have used AuraBoost and would
            like to share your experience, send it through the contact form and tell us you are
            happy for it to be quoted.
          </p>
          <Link to="/contact" className="btn-secondary mt-6">
            <Headphones className="h-4 w-4" />
            Share your experience
          </Link>
        </div>
      </div>
    </section>
  );
}
