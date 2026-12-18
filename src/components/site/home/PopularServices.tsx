import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Sparkles } from "lucide-react";
import { SERVICE_LANDINGS } from "@/content/services";
import { GUIDES } from "@/content/guides";

/** Homepage section with links to the dedicated service landing pages. */
export function PopularServices() {
  return (
    <section id="popular-services" className="border-b border-border bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <span className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-dark">
            Popular services
          </span>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-charcoal sm:text-4xl">
            Buy social media followers, likes and views
          </h2>
          <p className="mt-4 text-[17px] leading-8 text-slate">
            Explore the services customers order most. Each page explains what the service does,
            what to check before ordering and how it works inside your AuraBoost account.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICE_LANDINGS.map((service) => (
            <a
              key={service.slug}
              href={`/${service.slug}`}
              className="card-hover flex flex-col rounded-2xl border border-border bg-white p-5"
            >
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-light text-primary-dark">
                <Sparkles className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-display text-lg font-semibold text-charcoal">{service.name}</h3>
              <p className="mt-2 flex-1 text-sm leading-6 text-slate">{service.summary}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary-dark">
                Learn more <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Homepage teaser for the educational guides in /learn. */
export function LearnTeaser() {
  const featured = GUIDES.slice(0, 4);
  return (
    <section id="learn" className="border-b border-border bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-dark">
              Learn
            </span>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-charcoal sm:text-4xl">
              Understand SMM panels before you spend
            </h2>
            <p className="mt-4 text-[17px] leading-8 text-slate">
              Free, practical guides about social media marketing panels, engagement and how to
              compare services.
            </p>
          </div>
          <Link to="/learn" className="btn-secondary self-start md:self-auto">
            <BookOpen className="h-4 w-4" /> All guides
          </Link>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {featured.map((guide) => (
            <Link
              key={guide.slug}
              to="/learn/$slug"
              params={{ slug: guide.slug }}
              className="card-hover rounded-2xl border border-border bg-white p-5"
            >
              <h3 className="font-display text-lg font-semibold text-charcoal">{guide.h1}</h3>
              <p className="mt-2 text-sm leading-6 text-slate">{guide.summary}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-dark">
                Read the guide <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
