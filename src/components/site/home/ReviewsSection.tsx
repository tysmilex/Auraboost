import { Check, Facebook, Heart, Instagram, MessageCircle, Repeat2, Twitter } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { REVIEWS, REVIEW_NOTICE, SAMPLE_REVIEWS, type Review, type ReviewKind } from "@/content/reviews";

const PLATFORMS: Record<
  ReviewKind,
  { label: string; blurb: string; color: string; soft: string; Icon: LucideIcon }
> = {
  whatsapp: {
    label: "WhatsApp",
    blurb: "Messages from customers after an order",
    color: "#1F7A5C",
    soft: "#E7F6EF",
    Icon: MessageCircle,
  },
  instagram: {
    label: "Instagram",
    blurb: "Comments left under our posts",
    color: "#9B2C5E",
    soft: "#FBECF3",
    Icon: Instagram,
  },
  x: {
    label: "X (Twitter)",
    blurb: "Short posts and first impressions",
    color: "#111111",
    soft: "#F2F4F7",
    Icon: Twitter,
  },
  facebook: {
    label: "Facebook",
    blurb: "Comments on our page",
    color: "#1553A8",
    soft: "#E9F1FC",
    Icon: Facebook,
  },
};

/** Country flag and name, shown on every review format. */
function CountryTag({ review }: { review: Review }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.04] px-2 py-0.5 text-[10px] font-medium text-slate">
      <span aria-hidden="true">{review.flag}</span>
      {review.country}
    </span>
  );
}

/** Initials avatar with a per-person tint; a profile photo is used when supplied. */
function Avatar({ review, size = "h-9 w-9" }: { review: Review; size?: string }) {
  if (review.avatar) {
    return (
      <img
        src={review.avatar}
        alt=""
        loading="lazy"
        className={`${size} shrink-0 rounded-full object-cover`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`grid ${size} shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white`}
      style={{ backgroundColor: review.tint }}
    >
      {review.initials}
    </span>
  );
}

function PlatformMark({ kind, size = "h-3.5 w-3.5" }: { kind: ReviewKind; size?: string }) {
  const { Icon, color } = PLATFORMS[kind];
  return <Icon className={`${size} shrink-0`} style={{ color }} aria-hidden="true" />;
}

/** WhatsApp: a chat window with the customer's message and delivery ticks. */
function WhatsAppThread({ review }: { review: Review }) {
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-white">
      <header className="flex items-center gap-3 bg-[#075E54] px-4 py-3 text-white">
        <Avatar review={review} size="h-9 w-9" />
        <div className="min-w-0 flex-1">
          <div className="break-words text-sm font-semibold">{review.name}</div>
          <div className="break-words text-[11px] text-white/70">{review.handle}</div>
        </div>
        <PlatformMark kind="whatsapp" size="h-4 w-4" />
      </header>

      <div className="flex-1 bg-[#ECE5DD] px-3 py-4">
        <div className="flex justify-start">
          <div className="max-w-[92%] rounded-xl rounded-tl-sm bg-white px-3 py-2 text-[13px] leading-5 text-[#111111] shadow-sm">
            <p>{review.text}</p>
            <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-black/45">
              {review.time}
              <Check className="h-3 w-3" aria-hidden="true" />
              <Check className="-ml-2 h-3 w-3" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>

      <footer className="flex items-center justify-between gap-2 border-t border-border bg-white px-4 py-2.5">
        <CountryTag review={review} />
        <span className="text-[10px] font-medium text-muted-foreground">WhatsApp</span>
      </footer>
    </article>
  );
}

/** X: a timeline post with handle, country and a quiet action row. */
function XPost({ review }: { review: Review }) {
  return (
    <article className="flex h-full flex-col rounded-2xl border border-border bg-white p-4">
      <div className="flex items-start gap-3">
        <Avatar review={review} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
            <span className="break-words text-sm font-semibold text-charcoal">{review.name}</span>
            <span className="break-words text-xs text-muted-foreground">{review.handle}</span>
            <span aria-hidden="true" className="text-xs text-muted-foreground">
              ·
            </span>
            <span className="text-xs text-muted-foreground">{review.time}</span>
          </div>
          <p className="mt-1.5 text-[13.5px] leading-6 text-charcoal">{review.text}</p>
        </div>
        <PlatformMark kind="x" size="h-4 w-4" />
      </div>
      <div className="mt-auto flex items-center justify-between gap-3 pt-3">
        <CountryTag review={review} />
        <div className="flex items-center gap-5 text-muted-foreground">
          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
          <Repeat2 className="h-3.5 w-3.5" aria-hidden="true" />
          <Heart className="h-3.5 w-3.5" aria-hidden="true" />
        </div>
      </div>
    </article>
  );
}

/** Instagram: a comment under a post. */
function InstagramComment({ review }: { review: Review }) {
  return (
    <article className="flex h-full flex-col rounded-2xl border border-border bg-white p-4">
      <div className="flex items-start gap-3">
        <Avatar review={review} />
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] leading-6 text-charcoal">
            <span className="font-semibold">{review.name}</span>{" "}
            <span className="text-charcoal/90">{review.text}</span>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-muted-foreground">
            <span className="break-words">{review.handle}</span>
            <span>{review.time}</span>
            <span>Reply</span>
          </div>
        </div>
        <div className="flex flex-col items-center gap-3">
          <PlatformMark kind="instagram" size="h-4 w-4" />
          <Heart className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
        </div>
      </div>
      <div className="mt-auto pt-3">
        <CountryTag review={review} />
      </div>
    </article>
  );
}

/** Facebook: a comment on the page, with the familiar like/reply row. */
function FacebookComment({ review }: { review: Review }) {
  return (
    <article className="flex h-full flex-col rounded-2xl border border-border bg-white p-4">
      <div className="flex items-start gap-3">
        <Avatar review={review} />
        <div className="min-w-0 flex-1">
          <div className="rounded-2xl bg-[#F2F4F7] px-3 py-2.5">
            <div className="text-sm font-semibold text-charcoal">{review.name}</div>
            <p className="mt-1 text-[13.5px] leading-6 text-charcoal">{review.text}</p>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-muted-foreground">
            <span className="break-words">{review.handle}</span>
            <span>{review.time}</span>
            <span>Like</span>
            <span>Reply</span>
          </div>
        </div>
        <PlatformMark kind="facebook" size="h-4 w-4" />
      </div>
      <div className="mt-auto pt-3">
        <CountryTag review={review} />
      </div>
    </article>
  );
}

function ReviewCard({ review }: { review: Review }) {
  if (review.kind === "whatsapp") return <WhatsAppThread review={review} />;
  if (review.kind === "x") return <XPost review={review} />;
  if (review.kind === "instagram") return <InstagramComment review={review} />;
  return <FacebookComment review={review} />;
}

function PlatformRow({ kind }: { kind: ReviewKind }) {
  const { label, blurb, color, soft, Icon } = PLATFORMS[kind];
  const reviews = REVIEWS.filter((review) => review.kind === kind);
  if (reviews.length === 0) return null;

  return (
    <div>
      <div className="mb-3 flex items-center gap-2.5">
        <span
          className="grid h-8 w-8 place-items-center rounded-lg"
          style={{ backgroundColor: soft, color }}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h3 className="text-sm font-semibold text-charcoal">{label}</h3>
          <p className="text-[11px] text-muted-foreground">{blurb}</p>
        </div>
        <span className="ml-auto text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
          {reviews.length} reviews
        </span>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {reviews.map((review) => (
          <ReviewCard key={review.id} review={review} />
        ))}
      </div>
    </div>
  );
}

export function ReviewsSection() {
  return (
    <section id="reviews" className="border-y border-border bg-secondary py-16 sm:py-24">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-dark">
            Customer voices
          </span>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-charcoal sm:text-4xl">
            Where our customers talk about us
          </h2>
          <p className="mt-4 text-[17px] leading-8 text-slate">
            Two conversations from each platform we are active on, such as WhatsApp, Instagram, X and
            Facebook, from customers in Nigeria, Ghana, South Africa, the UK and the US.
          </p>

          {SAMPLE_REVIEWS && (
            <p className="mx-auto mt-5 flex max-w-xl items-start gap-2 rounded-xl border border-primary-soft bg-primary-light px-4 py-3 text-left text-xs leading-5 text-slate">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
              <span>
                <span className="font-semibold text-charcoal">Demo content.</span> {REVIEW_NOTICE}
              </span>
            </p>
          )}
        </div>

        <div className="mt-10 space-y-8">
          <PlatformRow kind="whatsapp" />
          <PlatformRow kind="instagram" />
          <PlatformRow kind="x" />
          <PlatformRow kind="facebook" />
        </div>

        <p className="mt-10 text-center text-xs text-muted-foreground">
          Real reviews are published only with the customer&apos;s permission. Nothing on this page
          is a performance guarantee. Results depend on the service you choose and the platform it
          runs on.
        </p>
      </div>
    </section>
  );
}
