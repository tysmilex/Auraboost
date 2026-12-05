import { Check, Heart, Instagram, MessageCircle, Repeat2, Twitter } from "lucide-react";
import { REVIEWS, REVIEW_NOTICE, SAMPLE_REVIEWS, type Review } from "@/content/reviews";

/** Small country indicator used on every review format. */
function CountryTag({ country }: { country: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-black/[0.04] px-2 py-0.5 text-[10px] font-medium text-slate">
      <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
      {country}
    </span>
  );
}

function Avatar({
  initials,
  tint,
  size = "h-9 w-9",
}: {
  initials: string;
  tint: string;
  size?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`grid ${size} shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white`}
      style={{ backgroundColor: tint }}
    >
      {initials}
    </span>
  );
}

/** WhatsApp: a chat window with incoming bubbles and delivery ticks. */
function WhatsAppThread({ review }: { review: Extract<Review, { kind: "whatsapp" }> }) {
  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-white">
      <header className="flex items-center gap-3 bg-[#075E54] px-4 py-3 text-white">
        <Avatar initials={review.initials} tint={review.tint} size="h-8 w-8" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">{review.name}</div>
          <div className="text-[11px] text-white/70">last seen today at {review.time}</div>
        </div>
        <MessageCircle className="h-4 w-4 text-white/70" />
      </header>

      <div className="space-y-2 bg-[#ECE5DD] px-3 py-4">
        {review.messages.map((message, index) => (
          <div
            key={`${review.id}-${index}`}
            className={`flex ${message.from === "customer" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-xl px-3 py-2 text-[13px] leading-5 shadow-sm ${
                message.from === "customer" ? "bg-[#DCF8C6] text-[#111111]" : "bg-white text-[#111111]"
              }`}
            >
              <p>{message.text}</p>
              <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-black/45">
                {message.time ?? review.time}
                <Check className="h-3 w-3" aria-hidden="true" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <footer className="flex items-center justify-between gap-2 border-t border-border bg-white px-4 py-2.5">
        <CountryTag country={review.country} />
        <span className="text-[10px] font-medium text-muted-foreground">WhatsApp</span>
      </footer>
    </article>
  );
}

/** X: a timeline post with handle, country and a quiet action row. */
function XPost({ review }: { review: Extract<Review, { kind: "x" }> }) {
  return (
    <article className="rounded-2xl border border-border bg-white p-4">
      <div className="flex items-start gap-3">
        <Avatar initials={review.initials} tint={review.tint} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
            <span className="truncate text-sm font-semibold text-charcoal">{review.name}</span>
            <span className="truncate text-xs text-muted-foreground">@{review.handle}</span>
            <span aria-hidden="true" className="text-xs text-muted-foreground">
              ·
            </span>
            <span className="text-xs text-muted-foreground">{review.time}</span>
            <Twitter className="ml-auto h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
          </div>
          <p className="mt-1.5 text-[13.5px] leading-6 text-charcoal">{review.text}</p>
          <div className="mt-2.5 flex items-center gap-4">
            <CountryTag country={review.country} />
          </div>
          <div className="mt-3 flex items-center gap-6 text-muted-foreground">
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <Repeat2 className="h-3.5 w-3.5" aria-hidden="true" />
            <Heart className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
        </div>
      </div>
    </article>
  );
}

/** Instagram: a comment thread under a post. */
function InstagramComment({ review }: { review: Extract<Review, { kind: "instagram" }> }) {
  return (
    <article className="rounded-2xl border border-border bg-white p-4">
      <div className="flex items-start gap-3">
        <Avatar initials={review.initials} tint={review.tint} />
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] leading-6 text-charcoal">
            <span className="font-semibold">{review.name}</span>{" "}
            <span className="text-charcoal/90">{review.text}</span>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-medium text-muted-foreground">
            <span>{review.time}</span>
            <span>Reply</span>
            <CountryTag country={review.country} />
          </div>
        </div>
        <Heart className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </div>
    </article>
  );
}

function ColumnHeader({
  icon: Icon,
  label,
  blurb,
}: {
  icon: typeof Instagram;
  label: string;
  blurb: string;
}) {
  return (
    <div className="mb-3 flex items-center gap-2">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary-light text-primary-dark">
        <Icon className="h-4 w-4" />
      </span>
      <div>
        <h3 className="text-sm font-semibold text-charcoal">{label}</h3>
        <p className="text-[11px] text-muted-foreground">{blurb}</p>
      </div>
    </div>
  );
}

export function ReviewsSection() {
  const whatsapp = REVIEWS.filter((r): r is Extract<Review, { kind: "whatsapp" }> => r.kind === "whatsapp");
  const x = REVIEWS.filter((r): r is Extract<Review, { kind: "x" }> => r.kind === "x");
  const instagram = REVIEWS.filter(
    (r): r is Extract<Review, { kind: "instagram" }> => r.kind === "instagram",
  );

  return (
    <section id="reviews" className="border-y border-border bg-secondary py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-dark">
            Customer voices
          </span>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-charcoal sm:text-4xl">
            Where our customers talk about us
          </h2>
          <p className="mt-4 text-[17px] leading-8 text-slate">
            Orders come from Nigeria, Ghana, Cameroon, South Africa, the UK, the US and Canada. This
            is how those conversations look across WhatsApp, X and Instagram.
          </p>

          {SAMPLE_REVIEWS && (
            <p className="mx-auto mt-5 flex max-w-xl items-start gap-2 rounded-xl border border-primary-soft bg-primary-light px-4 py-3 text-left text-xs leading-5 text-slate">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
              <span>
                <span className="font-semibold text-charcoal">Illustrative examples.</span>{" "}
                {REVIEW_NOTICE}
              </span>
            </p>
          )}
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-3 lg:gap-5">
          <div className="space-y-4">
            <ColumnHeader
              icon={MessageCircle}
              label="WhatsApp"
              blurb="Customers messaging about an order"
            />
            {whatsapp.map((review) => (
              <WhatsAppThread key={review.id} review={review} />
            ))}
          </div>

          <div className="space-y-4">
            <ColumnHeader icon={Twitter} label="X" blurb="Short posts and first impressions" />
            {x.map((review) => (
              <XPost key={review.id} review={review} />
            ))}
          </div>

          <div className="space-y-4">
            <ColumnHeader
              icon={Instagram}
              label="Instagram"
              blurb="Comments and quick feedback"
            />
            {instagram.map((review) => (
              <InstagramComment key={review.id} review={review} />
            ))}
          </div>
        </div>

        <p className="mt-8 text-center text-xs text-muted-foreground">
          Reviews are published only with the customer&apos;s permission. Nothing on this page is a
          performance guarantee — results depend on the service you choose and the platform it runs
          on.
        </p>
      </div>
    </section>
  );
}
