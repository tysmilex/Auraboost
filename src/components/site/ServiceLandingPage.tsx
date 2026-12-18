import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, CheckCircle2, ChevronRight, HelpCircle, Sparkles } from "lucide-react";
import { PublicLayout } from "./PublicLayout";
import { getServiceLanding, type ServiceLanding } from "@/content/services";
import { getGuide } from "@/content/guides";

export function ServiceLandingPage({ service }: { service: ServiceLanding }) {
  const related = service.related
    .map((slug) => getServiceLanding(slug))
    .filter((item): item is ServiceLanding => Boolean(item));
  const guides = service.guides
    .map((slug) => getGuide(slug))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <PublicLayout>
      <section className="border-b border-border bg-primary-light">
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
          <nav aria-label="Breadcrumb" className="text-xs font-medium text-slate">
            <Link to="/" className="hover:text-charcoal hover:underline">
              Home
            </Link>
            <span className="mx-2 text-muted-foreground">/</span>
            <span className="text-charcoal">{service.name}</span>
          </nav>
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-primary-dark">
            {service.eyebrow}
          </p>
          <h1 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-charcoal sm:text-5xl">
            {service.h1}
          </h1>
          <p className="mt-5 max-w-3xl text-[17px] leading-8 text-slate">{service.intro}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/auth" className="btn-primary px-6 py-3.5">
              Get started
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a href="/#services" className="btn-secondary px-6 py-3.5">
              See live prices
            </a>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="grid gap-4 sm:grid-cols-2">
          {service.highlights.map((item) => (
            <div key={item.title} className="rounded-2xl border border-border bg-card p-6">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-light text-primary-dark">
                <CheckCircle2 className="h-5 w-5" />
              </span>
              <h2 className="mt-4 font-display text-lg font-semibold text-charcoal">{item.title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate">{item.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-14 space-y-10">
          {service.sections.map((section) => (
            <section key={section.heading}>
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
        </div>

        <section className="mt-14" aria-labelledby="faq-heading">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-primary" />
            <h2 id="faq-heading" className="font-display text-2xl font-semibold tracking-[-0.02em] text-charcoal">
              {service.name} questions
            </h2>
          </div>
          <div className="mt-5 space-y-3">
            {service.faqs.map((faq) => (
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

        {related.length > 0 && (
          <section className="mt-14" aria-labelledby="related-heading">
            <h2 id="related-heading" className="font-display text-2xl font-semibold tracking-[-0.02em] text-charcoal">
              Related services
            </h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {related.map((item) => (
                <a
                  key={item.slug}
                  href={`/${item.slug}`}
                  className="card-hover block rounded-2xl border border-border bg-white p-5"
                >
                  <div className="font-display text-lg font-semibold text-charcoal">{item.name}</div>
                  <p className="mt-1.5 text-sm leading-6 text-slate">{item.summary}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-dark">
                    Learn more <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </a>
              ))}
            </div>
          </section>
        )}

        {guides.length > 0 && (
          <section className="mt-14" aria-labelledby="guides-heading">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-primary" />
              <h2 id="guides-heading" className="font-display text-2xl font-semibold tracking-[-0.02em] text-charcoal">
                Helpful guides
              </h2>
            </div>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {guides.map((guide) => (
                <li key={guide.slug}>
                  <Link
                    to="/learn/$slug"
                    params={{ slug: guide.slug }}
                    className="flex items-start gap-2 rounded-2xl border border-border bg-card p-4 text-sm font-semibold text-charcoal transition-colors hover:border-primary-soft hover:bg-primary-light"
                  >
                    <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    {guide.h1}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-14 rounded-3xl border border-border bg-primary-light p-6 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-xl font-semibold text-charcoal">
                Ready to order {service.name.toLowerCase()}?
              </h2>
              <p className="mt-1 text-sm leading-6 text-slate">
                Create an account, compare the live listings and track every order from your dashboard.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Link to="/auth" className="btn-primary">
                <Sparkles className="h-4 w-4" /> Create an account
              </Link>
              <Link to="/smm-panel" className="btn-secondary">
                About the panel
              </Link>
            </div>
          </div>
        </section>
      </section>
    </PublicLayout>
  );
}
