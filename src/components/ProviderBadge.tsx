export function ProviderBadge({ provider }: { provider?: string | null }) {
  const label = String(provider ?? "").trim();
  if (!label) return null;
  return (
    <span className="inline-flex items-center rounded-full border border-primary/30 bg-primary/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
      {label}
    </span>
  );
}
