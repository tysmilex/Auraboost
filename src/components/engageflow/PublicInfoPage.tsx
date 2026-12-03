import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowRight } from "lucide-react";
import { PageHero, PublicLayout } from "@/components/site/PublicLayout";

type InfoSection = {
  title: string;
  description: string;
  icon?: LucideIcon;
  items?: string[];
};

type PublicInfoPageProps = {
  eyebrow: string;
  title: string;
  intro: string;
  sections: InfoSection[];
  children?: ReactNode;
};

export function PublicInfoPage({ eyebrow, title, intro, sections, children }: PublicInfoPageProps) {
  return (
    <PublicLayout>
      <PageHero eyebrow={eyebrow} title={title} intro={intro} />

      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <div className="grid gap-5">
          {sections.map((section) => {
            const Icon = section.icon;
            return (
              <article key={section.title} className="rounded-3xl border border-border bg-card p-6 sm:p-8">
                <div className="flex items-start gap-4">
                  {Icon && (
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary-light text-primary-dark">
                      <Icon className="h-5 w-5" />
                    </span>
                  )}
                  <div>
                    <h2 className="font-display text-lg font-bold">{section.title}</h2>
                    <p className="mt-2 leading-7 text-muted-foreground">{section.description}</p>
                  </div>
                </div>
                {section.items && (
                  <ul className="mt-5 grid gap-3 border-t border-border pt-5 sm:grid-cols-2">
                    {section.items.map((item) => (
                      <li key={item} className="flex gap-2 text-sm leading-6">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                        {item}
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            );
          })}
          {children}
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-3xl border border-border bg-[#faf9ff] p-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-lg font-bold">Still need help?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Send a message to the AuraBoost support inbox, or open a request from the order it relates to.
            </p>
          </div>
          <Link to="/contact" className="btn-primary shrink-0">
            Contact support <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
