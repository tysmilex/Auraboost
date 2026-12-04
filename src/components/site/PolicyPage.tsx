import { Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { PageHero, PublicLayout } from "./PublicLayout";
import { site } from "@/config/site";

export type PolicySection = {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  /** True when the section contains a decision that is still to be confirmed. */
  pending?: boolean;
};

export function PolicyPage({
  eyebrow,
  title,
  intro,
  updated,
  sections,
  pendingNote,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  updated: string;
  sections: PolicySection[];
  pendingNote?: string;
}) {
  return (
    <PublicLayout>
      <PageHero eyebrow={eyebrow} title={title} intro={intro}>
        <p className="mt-6 inline-flex rounded-full border border-border bg-white px-3 py-1 text-xs font-semibold text-muted-foreground">
          Last updated: {updated}
        </p>
      </PageHero>

      <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        {pendingNote && (
          <div className="mb-8 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{pendingNote}</span>
          </div>
        )}

        <nav aria-label="On this page" className="mb-10 rounded-2xl border border-border bg-card p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">On this page</p>
          <ol className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
            {sections.map((s, i) => (
              <li key={s.heading}>
                <a href={`#section-${i + 1}`} className="text-foreground/75 hover:text-primary">
                  {i + 1}. {s.heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="space-y-10">
          {sections.map((s, i) => (
            <section key={s.heading} id={`section-${i + 1}`} className="scroll-mt-24">
              <h2 className="font-display text-xl font-extrabold">
                {i + 1}. {s.heading}
              </h2>
              {s.paragraphs?.map((p) => (
                <p key={p.slice(0, 32)} className="mt-3 text-sm leading-7 text-foreground/80">
                  {p}
                </p>
              ))}
              {s.bullets && (
                <ul className="mt-3 space-y-2">
                  {s.bullets.map((b) => (
                    <li key={b.slice(0, 32)} className="flex items-start gap-2 text-sm leading-7 text-foreground/80">
                      <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                      {b}
                    </li>
                  ))}
                </ul>
              )}
              {s.pending && (
                <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                  A detail in this section is still to be confirmed by {site.name}. Ask support for the
                  current position before relying on it.
                </p>
              )}
            </section>
          ))}
        </div>

        <div className="mt-12 rounded-2xl border border-border bg-[#faf9ff] p-6">
          <h2 className="font-display text-lg font-bold">Questions about this policy?</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Send the question through the contact form and it will be answered in writing. Include the
            policy name and the section number so it can be routed correctly.
          </p>
          <Link to="/contact" className="btn-secondary mt-4">
            Contact AuraBoost <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
