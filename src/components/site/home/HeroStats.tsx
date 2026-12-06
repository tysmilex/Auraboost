import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getPlatformStats } from "@/lib/platform-stats.functions";

const COUNT_DURATION = 1200;

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

const formatInteger = (value: number) => Math.round(value).toLocaleString("en-US");
const formatRate = (value: number) =>
  Number.isInteger(value) ? String(value) : value.toFixed(1);

/** Fires once, when the statistics strip first scrolls into view. */
function useEnteredViewport<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      setEntered(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setEntered(true);
          observer.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return { ref, entered };
}

/**
 * Counts from the previously shown value to the target whenever the target
 * changes, so a live update animates too. Reduced-motion visitors get the
 * final value immediately.
 */
function useCountUp(target: number | null, enabled: boolean) {
  const [display, setDisplay] = useState<number | null>(null);
  const current = useRef(0);

  useEffect(() => {
    if (target === null || !enabled) return;

    const reduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced || current.current === target) {
      current.current = target;
      setDisplay(target);
      return;
    }

    const from = current.current;
    const delta = target - from;
    let frame = 0;
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / COUNT_DURATION);
      const next = from + delta * easeOutCubic(progress);
      current.current = next;
      setDisplay(next);
      if (progress < 1) {
        frame = requestAnimationFrame(step);
      } else {
        current.current = target;
        setDisplay(target);
      }
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, enabled]);

  return display;
}

type StatCardProps = {
  label: string;
  target: number | null;
  enabled: boolean;
  loading: boolean;
  suffix?: string;
};

function StatCard({ label, target, enabled, loading, suffix }: StatCardProps) {
  const display = useCountUp(target, enabled);
  const finalValue =
    target === null ? "—" : suffix ? `${formatRate(target)}${suffix}` : formatInteger(target);

  return (
    <div
      className="flex min-w-0 flex-col rounded-xl border border-primary-soft bg-primary-light px-3 py-3 sm:rounded-2xl sm:px-4 sm:py-4 lg:px-5 lg:py-5"
      aria-label={`${label}: ${loading ? "loading" : finalValue}`}
    >
      <div
        aria-hidden="true"
        className="flex min-h-[1em] items-baseline whitespace-nowrap font-display text-[22px] font-semibold leading-none tracking-[-0.03em] text-charcoal tabular-nums sm:text-[32px] lg:text-[42px]"
      >
        {loading ? (
          <span className="mt-[0.15em] block h-[0.62em] w-[2.4em] animate-pulse rounded-md bg-primary-soft" />
        ) : display === null || target === null ? (
          <span className="text-primary-dark">—</span>
        ) : (
          <>
            {suffix ? formatRate(display) : formatInteger(display)}
            {suffix ? (
              <span className="ml-0.5 text-[0.52em] font-semibold tracking-normal text-primary-dark">
                {suffix}
              </span>
            ) : null}
          </>
        )}
      </div>
      <div className="mt-2 text-[10px] font-semibold uppercase leading-tight tracking-[0.07em] text-primary-dark sm:mt-3 sm:text-[11px] lg:text-xs">
        {label}
      </div>
    </div>
  );
}

/**
 * Three live platform statistics shown directly under the hero buttons. The
 * row never stacks: three equal cards stay side by side on phones as well.
 */
export function HeroStats() {
  const statsFn = useServerFn(getPlatformStats);
  const { ref, entered } = useEnteredViewport<HTMLDivElement>();

  const { data, isLoading, isError } = useQuery({
    queryKey: ["platform-stats"],
    queryFn: () => statsFn({}),
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    retry: 1,
  });

  const loading = isLoading && !isError;
  const available = !loading && data?.available === true;

  return (
    <section aria-label="AuraBoost platform statistics" className="mt-9">
      <div ref={ref} className="grid grid-cols-3 items-stretch gap-2 sm:gap-3 lg:gap-4">
        <StatCard
          label="Active Users"
          target={available ? data.activeUsers : null}
          enabled={entered}
          loading={loading}
        />
        <StatCard
          label="Total Orders"
          target={available ? data.completedOrders : null}
          enabled={entered}
          loading={loading}
        />
        <StatCard
          label="Completion Rate"
          target={available ? data.completionRate : null}
          enabled={entered}
          loading={loading}
          suffix="%"
        />
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
        Live platform data, updated automatically
      </p>
    </section>
  );
}
