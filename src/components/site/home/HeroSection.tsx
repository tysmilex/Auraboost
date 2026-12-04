import { Link } from "@tanstack/react-router";
import {
  Instagram, Youtube, Music2, Check, Sparkles, ArrowRight, TrendingUp,
} from "lucide-react";
import { site } from "@/config/site";

export function HeroSection() {
  return (
    <section className="relative overflow-hidden aura-surface">
      <div className="absolute inset-0 -z-10 aura-grid opacity-70" aria-hidden="true" />
      <div className="absolute -left-24 top-10 -z-10 h-72 w-72 rounded-full bg-[#7c3aed]/25 blur-3xl animate-blob" aria-hidden="true" />
      <div className="absolute -right-16 top-32 -z-10 h-80 w-80 rounded-full bg-[#06b6d4]/20 blur-3xl animate-blob" style={{ animationDelay: "3s" }} aria-hidden="true" />

      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-2 lg:px-8">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#ddd6fe] bg-white/80 px-4 py-1.5 text-xs font-semibold text-primary-dark shadow-sm">
            <Sparkles className="h-4 w-4" />
            Social media growth, without the guesswork
          </div>
          <h1 className="mt-6 font-display text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
            Grow your social presence with <span className="aura-text">one simple panel</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-8 text-muted-foreground sm:text-lg">
            {site.name} brings followers, likes, views and engagement for the platforms you use into
            one clear dashboard. Choose a service, see the price first, place your order and follow it
            until it is done.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link to="/auth" className="btn-primary px-6 py-3 text-base">
              Get started free <ArrowRight className="h-4 w-4" />
            </Link>
            <a href="#services" className="btn-secondary px-6 py-3 text-base">
              Explore services
            </a>
          </div>

          <ul className="mt-8 grid gap-3 sm:grid-cols-3">
            {["No password needed", "Prices shown before you order", "Order tracking built in"].map((t) => (
              <li key={t} className="flex items-start gap-2 text-sm text-foreground/80">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-md">
          <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-br from-[#7c3aed]/20 via-transparent to-[#06b6d4]/20 blur-2xl" aria-hidden="true" />
          <div className="rounded-3xl border border-white bg-white/90 p-5 shadow-2xl shadow-primary/10 backdrop-blur">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Your dashboard</div>
                <div className="mt-1 font-display text-lg font-extrabold">Active orders</div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Live
              </span>
            </div>

            <div className="mt-4 space-y-2.5">
              {[
                { icon: Instagram, color: "#E4405F", name: "Instagram Followers", status: "Processing" },
                { icon: Music2, color: "#111111", name: "TikTok Likes", status: "Completed" },
                { icon: Youtube, color: "#FF0000", name: "YouTube Views", status: "Pending" },
              ].map((row) => {
                const Icon = row.icon;
                const tone =
                  row.status === "Completed"
                    ? "bg-emerald-100 text-emerald-700"
                    : row.status === "Processing"
                      ? "bg-blue-100 text-blue-700"
                      : "bg-amber-100 text-amber-700";
                return (
                  <div key={row.name} className="flex items-center gap-3 rounded-2xl border border-border bg-white p-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl" style={{ background: `${row.color}14`, color: row.color }}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{row.name}</div>
                      <div className="text-[11px] text-muted-foreground">Progress tracked automatically</div>
                    </div>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${tone}`}>
                      {row.status}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-gradient-to-br from-[#7c3aed] to-[#4f46e5] p-3 text-white">
                <div className="text-[10px] font-bold uppercase tracking-wider opacity-80">Wallet balance</div>
                <div className="mt-1 text-lg font-black">₦ —</div>
                <div className="text-[10px] opacity-80">Shown after sign-in</div>
              </div>
              <div className="rounded-2xl border border-border bg-white p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Next order</div>
                <div className="mt-1 text-sm font-bold">Paste a link, pick a quantity</div>
                <div className="text-[10px] text-muted-foreground">Total shown before you confirm</div>
              </div>
            </div>
          </div>

          <div className="absolute -bottom-4 -left-4 hidden rounded-2xl border border-border bg-white p-3 shadow-xl sm:block">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-primary-light text-primary-dark">
                <TrendingUp className="h-4 w-4" />
              </span>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Platforms</div>
                <div className="text-sm font-bold">Updated from the live catalog</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function HowItWorks() {
  const steps = [
    { title: "Create your account", body: "Sign up with your email in under a minute. Your dashboard, wallet and order history are ready immediately." },
    { title: "Choose a service", body: "Pick a platform and a service. The live catalog shows the exact price, minimum and maximum quantity before you commit." },
    { title: "Submit your order", body: "Paste the link the service asks for, set your quantity and confirm. The charge comes from your wallet balance." },
    { title: "Track it to completion", body: "Follow every order from pending to processing to completed, with the full history kept in your account." },
  ];

  return (
    <section id="how-it-works" className="py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-bold uppercase tracking-[0.18em] text-primary">How it works</span>
          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Four steps from sign-up to delivery
          </h2>
          <p className="mt-4 text-muted-foreground">
            No sales calls, no waiting for a quote. Everything happens in your account.
          </p>
        </div>

        <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, i) => (
            <li key={step.title} className="relative rounded-3xl border border-border bg-card p-6 card-hover">
              <span className="absolute right-5 top-5 font-display text-4xl font-black text-primary/10">
                {i + 1}
              </span>
              <h3 className="mt-2 font-display text-lg font-bold">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>

        <div className="mt-10 text-center">
          <Link to="/auth" className="btn-primary">
            Create your account <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
