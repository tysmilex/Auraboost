import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Award, Crown, Medal, Sparkles, Star, Trophy } from "lucide-react";
import { getMyLoyalty } from "@/lib/loyalty/loyalty.functions";
import { badgeDefinition, loyaltyProgress, normalizeLevels } from "@/lib/loyalty/levels";
import { useCurrency } from "@/components/CurrencyProvider";

function levelIcon(code: string) {
  if (code === "diamond" || code === "platinum") return Crown;
  if (code === "gold" || code === "silver") return Trophy;
  return Medal;
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/**
 * Customer loyalty card: membership level, eligible completed-order spending,
 * progress to the next level, earned badges and membership history.
 * No cash, credits, free services or discounts are offered here.
 *
 * Thresholds are set in NGN (the settlement currency). Amounts display in the
 * customer's chosen display currency using the shared formatter.
 */
export function LoyaltyCard({ userId }: { userId: string }) {
  const loyaltyFn = useServerFn(getMyLoyalty);
  const { format, currency, settlementCurrency } = useCurrency();
  const { data, isLoading } = useQuery({
    queryKey: ["loyalty", userId],
    queryFn: () => loyaltyFn({}),
    staleTime: 30_000,
  });

  if (isLoading || !data) {
    return (
      <section
        className="rounded-2xl border border-border bg-card p-4 sm:rounded-3xl sm:p-6"
        aria-busy="true"
      >
        <div className="h-4 w-32 animate-pulse rounded bg-secondary" />
        <div className="mt-3 h-8 w-48 animate-pulse rounded bg-secondary" />
      </section>
    );
  }

  const levels = normalizeLevels(data.levels as any);
  const spend = Number((data.account as any)?.eligible_spend_ngn ?? 0);
  const progress = loyaltyProgress(spend, levels);
  const current = progress.current ?? levels[0] ?? null;
  const account = data.account as any;
  const highest = levels.find((level) => level.code === account?.highest_level_code) ?? current;
  const badgeByCode = new Map((data.badges as any[]).map((b) => [b.badge_code, b]));
  const levelBadges = levels.filter(
    (level) =>
      badgeByCode.has(level.code) || level.code === current?.code || level.code === "starter",
  );
  const achievements = (data.badges as any[])
    .map((row: any) => ({ ...row, def: badgeDefinition(row.badge_code) }))
    .filter((row) => row.def.kind === "achievement");
  const Icon = levelIcon(current?.code ?? "starter");
  const levelColor = current?.color ?? "#ff6a00";

  return (
    <section
      className="rounded-2xl border border-border bg-card sm:rounded-3xl"
      aria-labelledby="loyalty-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3.5 sm:px-6">
        <h2 id="loyalty-heading" className="flex items-center gap-2 text-sm font-bold sm:text-base">
          <Award className="h-4 w-4 text-primary" aria-hidden="true" /> AuraBoost Loyalty
        </h2>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Recognition programme · no cash rewards
        </span>
      </div>

      <div className="grid gap-4 p-4 sm:p-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <div
            className="rounded-2xl border border-white/10 bg-charcoal p-5 text-white shadow-lg"
            style={{ borderTopColor: levelColor, borderTopWidth: 4 }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/70">
                  Membership level
                </p>
                <p className="mt-1 flex items-center gap-2 text-2xl font-black sm:text-3xl">
                  <Icon className="h-6 w-6" aria-hidden="true" /> {current?.name ?? "Starter"}
                </p>
              </div>
              <span className="rounded-full border border-white/25 bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider">
                {current?.code ?? "starter"}
              </span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-white/70">
                  Eligible spending
                </p>
                <p className="mt-0.5 break-words text-xl font-black tabular-nums">{format(spend)}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-white/70">
                  Latest upgrade
                </p>
                <p className="mt-0.5 text-sm font-bold">{formatDate(account?.last_upgrade_at)}</p>
              </div>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-white/75">
              Based on completed, non-refunded orders. Thresholds are set in {settlementCurrency}
              {currency !== settlementCurrency ? ` and shown in ${currency} at today's display rate` : ""}.
              Wallet deposits, failed, cancelled and refunded orders do not count.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-background p-4">
            {progress.next ? (
              <>
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <span className="font-bold">Next: {progress.next.name}</span>
                  <span className="text-xs font-semibold text-primary-dark">
                    {format(progress.remaining)} to go
                  </span>
                </div>
                <div
                  className="mt-2.5 h-2.5 w-full rounded-full bg-secondary"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progress.percent}
                  aria-label="Progress to next membership level"
                >
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
                <div className="mt-2 flex flex-wrap justify-between gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                  <span>
                    {current?.name} · {format(current?.min_spend_ngn ?? 0)}
                  </span>
                  <span>
                    {progress.next.name} · {format(progress.next.min_spend_ngn)}
                  </span>
                </div>
              </>
            ) : (
              <p className="flex items-center gap-2 text-sm font-semibold">
                <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" /> You have reached
                the highest membership level.
              </p>
            )}
            {highest && highest.code !== current?.code && (
              <p className="mt-2 text-[11px] text-muted-foreground">
                Highest level earned:{" "}
                <span className="font-semibold text-foreground">{highest.name}</span>
              </p>
            )}
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Membership badges
            </h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {levelBadges.map((level) => {
                const earned = badgeByCode.has(level.code);
                const isCurrent = level.code === current?.code;
                return (
                  <span
                    key={level.code}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                      isCurrent
                        ? "border-primary/40 bg-primary-light text-primary-dark"
                        : earned
                          ? "border-border bg-background text-foreground"
                          : "border-dashed border-border text-muted-foreground"
                    }`}
                    title={
                      earned
                        ? `Earned ${formatDate(badgeByCode.get(level.code)?.awarded_at)}`
                        : `Reach ${format(level.min_spend_ngn)} eligible spending`
                    }
                  >
                    <Star className="h-3 w-3" aria-hidden="true" /> {level.name}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Achievements
            </h3>
            {achievements.length ? (
              <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
                {achievements.map((badge: any) => (
                  <li
                    key={badge.badge_code}
                    className="flex items-start gap-2.5 rounded-xl border border-border bg-background p-3"
                  >
                    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary-light text-primary-dark">
                      <Award className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-foreground">{badge.def.name}</p>
                      <p className="mt-0.5 break-words text-[11px] leading-relaxed text-muted-foreground">
                        {badge.def.description}
                      </p>
                      <p className="mt-1 text-[10px] font-semibold text-primary-dark">
                        Earned {formatDate(badge.awarded_at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 rounded-xl border border-dashed border-border bg-background p-3 text-xs text-muted-foreground">
                Complete your first eligible order to earn the First Order badge.
              </p>
            )}
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Membership history
            </h3>
            {data.history.length ? (
              <ul className="mt-2 max-h-52 space-y-2 overflow-y-auto pr-1">
                {data.history.map((event: any) => {
                  const title =
                    event.event_type === "level_upgrade"
                      ? `Upgraded to ${levels.find((l) => l.code === event.level_code)?.name ?? event.level_code}`
                      : event.event_type === "level_adjusted"
                        ? `Level updated to ${levels.find((l) => l.code === event.level_code)?.name ?? event.level_code}`
                        : event.event_type === "badge_awarded"
                          ? `Earned badge: ${badgeDefinition(event.badge_code).name}`
                          : event.event_type.replace(/_/g, " ");
                  return (
                    <li
                      key={event.id}
                      className="flex items-start justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2"
                    >
                      <span className="break-words text-[11px] font-semibold text-foreground">{title}</span>
                      <span className="shrink-0 text-[10px] text-muted-foreground">
                        {formatDate(event.created_at)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">
                No membership changes yet. Your history will appear here.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
