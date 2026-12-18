import { Link } from "@tanstack/react-router";
import { ArrowRight, BarChart3, Layers, ShieldCheck, Smartphone, TrendingUp, Zap } from "lucide-react";

const STEPS = [
  {
    title: "Create your account",
    body: "Create an account with your email and a password. Your dashboard, wallet and order history are ready immediately.",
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
    title: "No social logins needed",
    body: "Ordering uses the public link you paste, so there is no need to hand over access to your social account.",
  },
  {
    icon: BarChart3,
    title: "Prices and limits up front",
    body: "Each service lists its price per 1,000, minimum and maximum quantity, and what kind of link it needs before you order.",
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
          <Link to="/how-it-works" className="btn-secondary px-6 py-3.5">
            Read the full guide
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
