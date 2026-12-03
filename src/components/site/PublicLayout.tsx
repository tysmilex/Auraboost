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
    <section className="relative overflow-hidden border-b border-border aura-surface">
      <div className="absolute inset-0 -z-10 aura-grid opacity-60" aria-hidden="true" />
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-20">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-dark">{eyebrow}</p>
        <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-5xl">{title}</h1>
        <p className="mt-5 max-w-3xl text-base leading-8 text-muted-foreground sm:text-lg">{intro}</p>
        {children}
      </div>
    </section>
  );
}
