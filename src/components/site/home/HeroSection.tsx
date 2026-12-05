import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  LogIn,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { photos } from "@/config/media";

const TRUST = [
  "Secure sign-up with email and password",
  "Prices shown before you order",
  "Every order tracked in your dashboard",
];

export function HeroSection() {
  return (
    <section className="bg-white">
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 pb-12 pt-8 sm:gap-12 sm:px-6 sm:pt-16 lg:grid-cols-[1.02fr_1fr] lg:gap-16 lg:px-8 lg:pb-24 lg:pt-20">
        <div className="max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary-soft bg-primary-light px-3 py-1 text-[11px] font-semibold text-primary-dark sm:py-1.5 sm:text-xs">
            <Sparkles className="h-3.5 w-3.5" />
            Social media growth, made simple
          </span>

          <h1 className="mt-4 font-display text-[31px] font-semibold leading-[1.08] tracking-[-0.035em] text-charcoal sm:mt-6 sm:text-[52px] lg:text-[62px]">
            Grow your social media presence.
          </h1>

          <p className="mt-3 max-w-lg text-[15px] leading-7 text-slate sm:mt-5 sm:text-lg sm:leading-8">
            Get followers, engagement and social media growth with simple and affordable services —
            priced up front and tracked from one clear dashboard.
          </p>

          <div className="mt-6 flex flex-col gap-2.5 sm:mt-8 sm:flex-row sm:gap-3">
            <Link to="/auth" className="btn-primary px-5 py-3 text-[15px] sm:px-6 sm:py-3.5 sm:text-base">
              Get started
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a href="#services" className="btn-secondary px-5 py-3 text-[15px] sm:px-6 sm:py-3.5 sm:text-base">
              Explore services
            </a>
          </div>

          <ul className="mt-6 flex flex-col gap-2 text-[13px] text-slate sm:mt-9 sm:flex-row sm:flex-wrap sm:gap-3 sm:text-sm lg:gap-x-6">
            {TRUST.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <span className="grid h-4.5 w-4.5 shrink-0 place-items-center rounded-full bg-primary-light text-primary sm:h-5 sm:w-5">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative">
          <div className="overflow-hidden rounded-2xl border border-border bg-secondary shadow-[0_28px_60px_-32px_rgba(17,17,17,0.45)] sm:rounded-[26px]">
            <img
              src={photos.hero.src}
              srcSet={photos.hero.srcSet}
              sizes="(min-width: 1024px) 520px, 100vw"
              width={photos.hero.width}
              height={photos.hero.height}
              alt={photos.hero.alt}
              className="aspect-[4/3] w-full object-cover"
              fetchPriority="high"
              decoding="async"
            />
          </div>

          <div className="absolute -bottom-6 left-4 hidden items-center gap-3 rounded-2xl border border-border bg-white px-4 py-3 shadow-[0_16px_40px_-24px_rgba(17,17,17,0.5)] sm:flex">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-white">
              <BadgeCheck className="h-5 w-5" />
            </span>
            <div>
              <div className="text-sm font-semibold text-charcoal">Live service catalog</div>
              <div className="text-xs text-muted-foreground">
                Real prices, minimums and maximums
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function AccountAccess() {
  return (
    <section id="account" className="border-y border-border bg-primary-light">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-20 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-2xl font-semibold tracking-[-0.03em] text-charcoal sm:text-4xl">
            Sign in or create your account
          </h2>
          <p className="mt-2.5 text-[15px] leading-7 text-slate sm:mt-4 sm:text-[17px] sm:leading-8">
            One account holds your wallet balance, your order history and every support
            conversation — so nothing gets lost between platforms.
          </p>
        </div>

        <div className="mt-7 grid gap-3 sm:mt-10 sm:grid-cols-2 sm:gap-4">
          <div className="rounded-2xl border border-border bg-white p-5 sm:p-8">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-white sm:h-11 sm:w-11 sm:rounded-xl">
              <UserPlus className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
            </span>
            <h3 className="mt-4 font-display text-lg font-semibold text-charcoal sm:mt-5 sm:text-xl">
              Create your account
            </h3>
            <ul className="mt-3 space-y-2 text-[13px] text-slate sm:mt-4 sm:space-y-2.5 sm:text-sm">
              {[
                "Create an account with your email and a password",
                "See the full catalog and every price",
                "Place, track and review your orders",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={3} />
                  {line}
                </li>
              ))}
            </ul>
            <Link to="/auth" className="btn-primary mt-5 w-full py-3 text-[15px] sm:mt-6 sm:py-3.5 sm:text-base">
              Get started
              <ArrowRight className="h-4 w-4" />
            </Link>
            <p className="mt-3 text-center text-xs text-muted-foreground">
              No payment details needed to create an account.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-white p-5 sm:p-8">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-secondary text-charcoal sm:h-11 sm:w-11 sm:rounded-xl">
              <LogIn className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
            </span>
            <h3 className="mt-4 font-display text-lg font-semibold text-charcoal sm:mt-5 sm:text-xl">
              Already have an account?
            </h3>
            <p className="mt-3 text-[13px] leading-6 text-slate sm:mt-4 sm:text-sm">
              Pick up where you left off — check an order, top up your wallet or open a support
              ticket. Your dashboard is exactly as you left it.
            </p>
            <Link to="/auth" className="btn-secondary mt-5 w-full py-3 text-[15px] sm:mt-6 sm:py-3.5 sm:text-base">
              Sign in
            </Link>
            <p className="mt-3 text-center text-xs text-muted-foreground">
              Trouble getting in?{" "}
              <Link to="/support" className="font-semibold text-primary-dark underline">
                Account help
              </Link>
            </p>
          </div>
        </div>

        <p className="mt-6 flex items-center justify-center gap-2 text-center text-xs text-slate sm:mt-8">
          <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
          Your AuraBoost account is protected by your own password. We never ask for your social
          media login.
        </p>
      </div>
    </section>
  );
}
