import type { ReactNode } from "react";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { WhatsAppButton } from "./WhatsAppButton";
import { businessDefaults, type BusinessProfile } from "@/config/site";

export function PublicLayout({
  children,
  business = businessDefaults,
}: {
  children: ReactNode;
  business?: BusinessProfile;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter business={business} />
      <WhatsAppButton business={business} />
    </div>
  );
}

/** Consistent page hero for the public information pages. */
export function PageHero({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  children?: ReactNode;
}) {
  return (
    <section className="border-b border-border bg-primary-light">
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-20">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-dark">
          {eyebrow}
        </p>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-charcoal sm:text-5xl">
          {title}
        </h1>
        <p className="mt-5 max-w-3xl text-[17px] leading-8 text-slate">{intro}</p>
        {children}
      </div>
    </section>
  );
}
