import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, ChevronRight, Clock, HelpCircle, Sparkles } from "lucide-react";
import { PublicLayout } from "./PublicLayout";
import type { Guide } from "@/content/guides";
import { GUIDES, getGuide } from "@/content/guides";
import { getServiceLanding, type ServiceLanding } from "@/content/services";

function formatDate(value: string) {
  try {
    return new Date(`${value}T00:00:00Z`).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  } catch {
    return value;
  }
}

export function GuidePage({ guide }: { guide: Guide }) {
  const services = guide.relatedServices
    .map((slug) => getServiceLanding(slug))
    .filter((item): item is ServiceLanding => Boolean(item));
  const relatedGuides = guide.relatedGuides
    .map((slug) => getGuide(slug))
    .filter((item): item is Guide => Boolean(item));

  return (
    <PublicLayout>
      <article>
        <header className="border-b border-border bg-primary-light">
          <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
            <nav aria-label="Breadcrumb" className="text-xs font-medium text-slate">
              <Link to="/" className="hover:text-charcoal hover:underline">
                Home
              </Link>
              <span className="mx-2 text-muted-foreground">/</span>
              <Link to="/learn" className="hover:text-charcoal hover:underline">
                Learn
              </Link>
              <span className="mx-2 text-muted-foreground">/</span>
              <span className="text-charcoal">{guide.h1}</span>
            </nav>
            <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-primary-dark">
              AuraBoost Learn
            </p>
            <h1 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-charcoal sm:text-[44px] sm:leading-tight">
              {guide.h1}
            </h1>
            <p className="mt-4 text-[17px] leading-8 text-slate">{guide.summary}</p>
            <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span>By AuraBoost</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" /> {guide.readingMinutes} min read
              </span>
              <span>Updated {formatDate(guide.modified)}</span>
            </p>
          </div>
        </header>

        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
          {guide.sections.map((section) => (
            <section key={section.heading} className="mb-10">
              <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-charcoal">
                {section.heading}
              </h2>
              {section.paragraphs?.map((text) => (
                <p key={text.slice(0, 40)} className="mt-4 text-[16px] leading-8 text-foreground/80">
                  {text}
                </p>
              ))}
              {section.bullets && (
                <ul className="mt-4 space-y-2.5">
                  {section.bullets.map((item) => (
                    <li key={item.slice(0, 40)} className="flex items-start gap-2.5 text-[16px] leading-7 text-foreground/80">
                      <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          {guide.faqs && guide.faqs.length > 0 && (
            <section className="mt-12" aria-labelledby="guide-faq-heading">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-5 w-5 text-primary" />
                <h2 id="guide-faq-heading" className="font-display text-2xl font-semibold tracking-[-0.02em] text-charcoal">
                  Common questions
                </h2>
              </div>
              <div className="mt-5 space-y-3">
                {guide.faqs.map((faq) => (
                  <details key={faq.question} className="group rounded-2xl border border-border bg-card px-5 py-4 open:shadow-sm">
                    <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-sm font-semibold marker:hidden">
                      <span>{faq.question}</span>
                      <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition group-open:rotate-90" />
                    </summary>
                    <p className="mt-3 text-sm leading-7 text-muted-foreground">{faq.answer}</p>
                  </details>
                ))}
              </div>
            </section>
          )}

          {services.length > 0 && (
            <section className="mt-12" aria-labelledby="guide-services-heading">
              <h2 id="guide-services-heading" className="font-display text-2xl font-semibold tracking-[-0.02em] text-charcoal">
                Explore AuraBoost services
              </h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {services.map((service) => (
                  <a
                    key={service.slug}
                    href={`/${service.slug}`}
                    className="card-hover block rounded-2xl border border-border bg-white p-5"
                  >
                    <div className="font-display text-lg font-semibold text-charcoal">{service.name}</div>
                    <p className="mt-1.5 text-sm leading-6 text-slate">{service.summary}</p>
                    <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-dark">
                      View service <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </a>
                ))}
              </div>
            </section>
          )}

          {relatedGuides.length > 0 && (
            <section className="mt-12" aria-labelledby="related-guides-heading">
              <div className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-primary" />
                <h2 id="related-guides-heading" className="font-display text-2xl font-semibold tracking-[-0.02em] text-charcoal">
                  Keep reading
                </h2>
              </div>
              <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                {relatedGuides.map((item) => (
                  <li key={item.slug}>
                    <Link
                      to="/learn/$slug"
                      params={{ slug: item.slug }}
                      className="flex items-start gap-2 rounded-2xl border border-border bg-card p-4 text-sm font-semibold text-charcoal transition-colors hover:border-primary-soft hover:bg-primary-light"
                    >
                      <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      {item.h1}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="mt-12 rounded-3xl border border-border bg-primary-light p-6 sm:p-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-xl font-semibold text-charcoal">
                  Put the advice into practice
                </h2>
                <p className="mt-1 text-sm leading-6 text-slate">
                  Compare live services, see the price per 1,000 and track every order in one dashboard.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-3">
                <Link to="/auth" className="btn-primary">
                  <Sparkles className="h-4 w-4" /> Create an account
                </Link>
                <Link to="/smm-panel" className="btn-secondary">
                  Explore the SMM panel
                </Link>
              </div>
            </div>
          </section>
        </div>
      </article>
    </PublicLayout>
  );
}

export function LearnIndex() {
  return (
    <PublicLayout>
      <section className="border-b border-border bg-primary-light">
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-20">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-dark">Learn</p>
          <h1 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-charcoal sm:text-5xl">
            Guides to SMM panels and social media engagement
          </h1>
          <p className="mt-5 max-w-3xl text-[17px] leading-8 text-slate">
            Plain-language guides that explain how social media marketing panels work, how to compare
            services and how to use engagement services as part of a wider content plan.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="grid gap-4 sm:grid-cols-2">
          {GUIDES.map((guide) => (
            <Link
              key={guide.slug}
              to="/learn/$slug"
              params={{ slug: guide.slug }}
              className="card-hover flex flex-col rounded-2xl border border-border bg-card p-6"
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary-dark">
                <BookOpen className="h-3.5 w-3.5" /> {guide.readingMinutes} min read
              </span>
              <h2 className="mt-3 font-display text-xl font-semibold text-charcoal">{guide.h1}</h2>
              <p className="mt-2 flex-1 text-sm leading-6 text-slate">{guide.summary}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary-dark">
                Read the guide <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </div>

        <section className="mt-12 rounded-3xl border border-border bg-primary-light p-6 sm:p-8">
          <h2 className="font-display text-xl font-semibold text-charcoal">Looking for a service?</h2>
          <p className="mt-1 text-sm leading-6 text-slate">
            Browse the landing pages for the services AuraBoost offers, or compare live prices inside your account.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link to="/smm-panel" className="btn-primary">
              Explore the SMM panel <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/faq" className="btn-secondary">
              Help centre
            </Link>
          </div>
        </section>
      </section>
    </PublicLayout>
  );
}
