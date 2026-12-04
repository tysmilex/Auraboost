import { Link } from "@tanstack/react-router";
import { Zap, ShieldCheck, Headphones, BarChart3, Layers, Smartphone, Star } from "lucide-react";

const BENEFITS = [
  { icon: Layers, title: "One dashboard for every platform", body: "Instagram, TikTok, YouTube, X, Facebook and more in a single account instead of a folder full of bookmarks." },
  { icon: BarChart3, title: "Prices and limits shown up front", body: "Each service lists its price per 1,000, minimum and maximum quantity, and what kind of link it needs — before you order." },
  { icon: Zap, title: "Straightforward ordering", body: "Choose, paste, confirm. Orders and mass orders both run through the same clear form, with the total shown first." },
  { icon: Headphones, title: "Support that keeps the history", body: "Questions and order problems are handled inside your account, so the whole conversation stays next to the order it is about." },
  { icon: ShieldCheck, title: "No passwords, ever", body: "Services work from public links only. AuraBoost never asks for your social media password or two-factor codes." },
  { icon: Smartphone, title: "Built for phones as well as desktops", body: "Order, fund your wallet and check progress from a phone without pinching or scrolling sideways." },
];

export function WhyAuraBoost() {
  return (
    <section id="why" className="py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Why AuraBoost</span>
          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Built to be simple, clear and dependable
          </h2>
          <p className="mt-4 text-muted-foreground">
            Every claim below maps to something the platform actually does today.
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {BENEFITS.map((b) => {
            const Icon = b.icon;
            return (
              <div key={b.title} className="rounded-3xl border border-border bg-card p-6 card-hover">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary-light text-primary-dark">
                  <Icon className="h-6 w-6" />
                </span>
                <h3 className="mt-5 font-display text-lg font-bold">{b.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{b.body}</p>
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
    <section className="border-y border-border bg-[#faf9ff] py-16 sm:py-20">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <span className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Customer stories</span>
          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Real reviews only
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-muted-foreground">
            We publish a review only when a customer gives us permission to quote them. There are no
            placeholder faces, invented names or made-up star ratings on this page.
          </p>
        </div>

        <div className="mt-10 rounded-3xl border border-dashed border-[#c4b5fd] bg-white p-8 text-center sm:p-12">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary-light text-primary-dark">
            <Star className="h-7 w-7" />
          </span>
          <h3 className="mt-4 font-display text-lg font-bold">No published reviews yet</h3>
          <p className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground">
            This space is ready for genuine customer feedback. If you have used AuraBoost and would like
            to share your experience, send it through the contact form and tell us you are happy for it
            to be quoted.
          </p>
          <Link to="/contact" className="btn-secondary mt-6">
            Share your experience
          </Link>
        </div>
      </div>
    </section>
  );
}
