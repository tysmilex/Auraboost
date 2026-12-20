import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { TERMS_INTRO, TERMS_SECTIONS, TERMS_UPDATED } from "@/content/terms";

export const Route = createFileRoute("/_authenticated/terms")({
  head: () => ({ meta: [{ title: "Terms & Conditions | AuraBoost" }] }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl animate-float-up space-y-6">
      <header>
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary-dark">Legal</p>
        <h1 className="mt-1 text-2xl font-black sm:text-3xl">Terms &amp; Conditions</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{TERMS_INTRO}</p>
        <p className="mt-3 inline-flex rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-muted-foreground">
          Last updated: {TERMS_UPDATED}
        </p>
      </header>

      <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          This is a working draft for AuraBoost. Have qualified legal counsel review the final text, and confirm the
          contracting entity, governing law and jurisdiction before it is relied on as a final agreement.
        </span>
      </div>

      <nav aria-label="On this page" className="rounded-2xl border border-border bg-card p-5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">On this page</p>
        <ol className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
          {TERMS_SECTIONS.map((section, index) => (
            <li key={section.heading}>
              <a
                href={`#terms-${index + 1}`}
                className="inline-flex min-h-11 items-center text-foreground/80 hover:text-primary-dark hover:underline"
              >
                {index + 1}. {section.heading}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="space-y-8">
        {TERMS_SECTIONS.map((section, index) => (
          <section key={section.heading} id={`terms-${index + 1}`} className="scroll-mt-24">
            <h2 className="font-display text-lg font-extrabold sm:text-xl">
              {index + 1}. {section.heading}
            </h2>
            {section.paragraphs?.map((paragraph) => (
              <p key={paragraph.slice(0, 40)} className="mt-2.5 text-sm leading-7 text-foreground/85">
                {paragraph}
              </p>
            ))}
            {section.bullets && (
              <ul className="mt-2.5 space-y-2">
                {section.bullets.map((bullet) => (
                  <li key={bullet.slice(0, 40)} className="flex items-start gap-2 text-sm leading-7 text-foreground/85">
                    <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                    {bullet}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      <div className="rounded-2xl border border-border bg-primary-light p-5">
        <h2 className="font-display text-lg font-bold">Questions about these terms?</h2>
        <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
          Open a support ticket and include the section number so the question reaches the right person.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to="/tickets" className="btn-primary h-10 px-4 text-sm">
            Open a ticket <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link to="/contact" className="btn-secondary h-10 px-4 text-sm">
            Contact form
          </Link>
          <Link to="/terms-of-service" className="btn-secondary h-10 px-4 text-sm">
            Public page
          </Link>
        </div>
      </div>
    </div>
  );
}
