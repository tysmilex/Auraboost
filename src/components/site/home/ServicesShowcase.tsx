import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Instagram,
  Youtube,
  Twitter,
  Facebook,
  Linkedin,
  Send,
  Music2,
  Camera,
  Hash,
  Sparkles,
  ChevronRight,
  Loader2,
  MessageSquareQuote,
  ArrowRight,
} from "lucide-react";
import { getPublicCatalog } from "@/lib/public-catalog.functions";
import { useCurrency } from "@/components/CurrencyProvider";

const PLATFORM_META: Record<string, { icon: any; color: string }> = {
  Instagram: { icon: Instagram, color: "#E4405F" },
  TikTok: { icon: Music2, color: "#111111" },
  YouTube: { icon: Youtube, color: "#FF0000" },
  "Twitter / X": { icon: Twitter, color: "#1DA1F2" },
  X: { icon: Twitter, color: "#111111" },
  Facebook: { icon: Facebook, color: "#1877F2" },
  LinkedIn: { icon: Linkedin, color: "#0A66C2" },
  Telegram: { icon: Send, color: "#26A5E4" },
  Pinterest: { icon: Hash, color: "#E60023" },
  Snapchat: { icon: Camera, color: "#E0B000" },
  Reddit: { icon: MessageSquareQuote, color: "#FF4500" },
};

const platformMeta = (name: string) => PLATFORM_META[name] ?? { icon: Sparkles, color: "#ff6a00" };

export function ServicesShowcase() {
  const { format } = useCurrency();
  const catalogFn = useServerFn(getPublicCatalog);
  const { data, isLoading } = useQuery({
    queryKey: ["public-catalog"],
    queryFn: () => catalogFn({}),
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: true,
  });

  const platforms = data?.platforms ?? [];
  const [active, setActive] = useState<string | null>(null);
  const currentPlatform = active ?? platforms[0]?.platform ?? null;

  const selected = useMemo(() => {
    const all = data?.featured ?? [];
    return currentPlatform ? all.filter((s) => s.platform === currentPlatform) : all;
  }, [data, currentPlatform]);

  return (
    <section id="services" className="border-b border-border bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-dark">
              Services
            </span>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-charcoal sm:text-4xl">
              Every platform, in one place
            </h2>
            <p className="mt-4 text-[17px] leading-8 text-slate">
              This section is generated from the live service catalog. Prices are per 1,000 units
              and are shown exactly as they appear when you order.
            </p>
          </div>
          <Link to="/auth" className="btn-secondary self-start md:self-auto">
            Open the full catalog
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {isLoading ? (
          <div className="mt-12 flex items-center justify-center gap-2 rounded-2xl border border-border bg-secondary p-12 text-slate">
            <Loader2 className="h-5 w-5 animate-spin" /> Loading the live catalog…
          </div>
        ) : platforms.length === 0 ? (
          <div className="mt-12 rounded-2xl border border-dashed border-primary-soft bg-primary-light p-10 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-white text-primary">
              <Sparkles className="h-6 w-6" />
            </span>
            <h3 className="mt-4 font-display text-lg font-semibold text-charcoal">
              The catalog is being refreshed
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate">
              No services are published at this moment. Rather than showing made-up prices, this
              section stays empty until the live catalog is back. Create an account and we will let
              you know as soon as ordering reopens.
            </p>
            <Link to="/contact" className="btn-secondary mt-5">
              Ask about availability
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-10 flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
              {platforms.map((p) => {
                const meta = platformMeta(p.platform);
                const Icon = meta.icon;
                const isActive = currentPlatform === p.platform;
                return (
                  <button
                    key={p.platform}
                    type="button"
                    onClick={() => setActive(p.platform)}
                    aria-pressed={isActive}
                    className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors ${
                      isActive
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-white text-slate hover:border-primary-soft hover:bg-primary-light hover:text-charcoal"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {p.platform}
                    <span
                      className={`rounded-full px-1.5 text-[10px] ${
                        isActive ? "bg-white/20 text-white" : "bg-secondary text-slate"
                      }`}
                    >
                      {p.serviceCount}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {selected.map((s) => {
                const meta = platformMeta(s.platform);
                const Icon = meta.icon;
                return (
                  <div
                    key={s.id}
                    className="card-hover flex flex-col rounded-2xl border border-border bg-white p-5"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl"
                        style={{ background: "#FFF2EB", color: "#111111" }}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-muted-foreground">{s.platform}</div>
                        <h3 className="break-words font-semibold leading-snug text-charcoal">{s.name}</h3>
                      </div>
                    </div>
                    <p className="mt-3 break-words text-sm text-slate">
                      {s.category ?? "Live service"} · min {s.minQuantity.toLocaleString()} · max{" "}
                      {s.maxQuantity.toLocaleString()}
                    </p>
                    <div className="mt-4 flex items-end justify-between border-t border-border pt-4">
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Per 1,000
                        </div>
                        <div className="text-lg font-semibold text-charcoal">
                          {format(s.pricePerThousand)}
                        </div>
                      </div>
                      <Link
                        to="/auth"
                        className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-dark transition-colors hover:underline"
                      >
                        Order <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="mt-6 text-xs text-muted-foreground">
              Showing {selected.length} of {data?.totalServices.toLocaleString()} live services
              across {data?.totalPlatforms} platforms. Sign in for the complete list, minimum and
              maximum quantities, and the exact link type each service needs.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
