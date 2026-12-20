import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Search, ChevronDown, LifeBuoy, Mail, AlertTriangle, ArrowRight } from "lucide-react";
import { FAQ_CATEGORIES } from "@/content/faq";
import { PageHero, PublicLayout } from "./PublicLayout";

export function HelpCentre() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("all");

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FAQ_CATEGORIES.filter((c) => category === "all" || c.id === category)
      .map((c) => ({
        ...c,
        items: q
          ? c.items.filter(
              (i) =>
                i.question.toLowerCase().includes(q) || i.answer.toLowerCase().includes(q),
            )
          : c.items,
      }))
      .filter((c) => c.items.length > 0);
  }, [query, category]);

  const total = results.reduce((n, c) => n + c.items.length, 0);

  return (
    <PublicLayout>
      <PageHero
        eyebrow="Help centre"
        title="Answers, in plain language"
        intro="Search the questions customers ask most, or browse by topic. If your question is about a specific order, the fastest route is a support request opened from that order."
      >
        <div className="relative mt-8 max-w-xl">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search the help centre…"
            aria-label="Search the help centre"
            className="h-12 w-full rounded-2xl border border-border bg-white pl-11 pr-4 text-base shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25 sm:text-sm"
          />
        </div>
      </PageHero>

      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[16rem_1fr] lg:px-8">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-border bg-card p-3">
            <p className="px-2 pb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Topics
            </p>
            <nav className="flex flex-wrap gap-1.5 lg:flex-col">
              <button
                type="button"
                onClick={() => setCategory("all")}
                className={`min-h-11 rounded-lg px-3 py-2 text-left text-sm font-medium transition ${
                  category === "all" ? "bg-primary text-primary-foreground" : "hover:bg-primary-light"
                }`}
              >
                All questions
              </button>
              {FAQ_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className={`min-h-11 rounded-lg px-3 py-2 text-left text-sm font-medium transition ${
                    category === c.id ? "bg-primary text-primary-foreground" : "hover:bg-primary-light"
                  }`}
                >
                  {c.title}
                </button>
              ))}
            </nav>
          </div>

          <div className="mt-4 rounded-2xl border border-border bg-card p-4">
            <LifeBuoy className="h-5 w-5 text-primary" />
            <p className="mt-2 text-sm font-bold">Still stuck?</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Send a message and it reaches the support inbox with a reference you can follow.
            </p>
            <div className="mt-2 flex flex-col">
              <Link to="/tickets" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary-dark hover:underline">
                Open a support ticket <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link to="/contact" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary-dark hover:underline">
                Contact form (fallback) <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </aside>

        <div>
          {query && (
            <p className="mb-4 text-sm text-muted-foreground">
              {total} {total === 1 ? "answer" : "answers"} matching “{query}”
            </p>
          )}

          {results.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-white p-10 text-center">
              <p className="font-semibold">Nothing matched that search</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Try a different word, or send the question to support and we will answer it directly.
              </p>
              <Link to="/contact" className="btn-secondary mt-5">
                <Mail className="h-4 w-4" /> Ask support
              </Link>
            </div>
          ) : (
            <div className="space-y-10">
              {results.map((c) => (
                <section key={c.id} id={c.id} aria-labelledby={`${c.id}-heading`}>
                  <h2 id={`${c.id}-heading`} className="font-display text-xl font-extrabold">
                    {c.title}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">{c.description}</p>
                  <div className="mt-4 space-y-2.5">
                    {c.items.map((item) => (
                      <details
                        key={item.question}
                        className="group rounded-2xl border border-border bg-card px-5 py-4 open:border-primary-soft open:shadow-sm"
                      >
                        <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-sm font-semibold marker:hidden">
                          <span>{item.question}</span>
                          <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition group-open:rotate-180" />
                        </summary>
                        <div className="mt-3 text-sm leading-7 text-muted-foreground">
                          {item.answer}
                          {item.pending && (
                            <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                              This answer includes a policy detail that is still being confirmed. Ask
                              support for the current position before relying on it.
                            </p>
                          )}
                        </div>
                      </details>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </section>
    </PublicLayout>
  );
}
