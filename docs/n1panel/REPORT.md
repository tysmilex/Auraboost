# N1 Panel catalogue report

Read from the live API on 9 December 2026.

- Endpoint: `POST https://n1panel.com/api/v2` with `action=services`
- Account balance reported by the provider: 0.0013470 USD
- Services listed: **1,422**
- Unique N1 service IDs: **1,422** (no duplicate IDs)
- Provider currency: **USD**
- Categories: **120**
- Platforms: **13** (12 named platforms, plus a group with no platform in the name)

The complete per-service record is produced by **Admin -> N1 Orders -> Export catalogue**, which writes a CSV from
the imported rows. The CSV holds the N1 service ID, the provider name and price, the markup, the AuraBoost price in USD
and NGN, minimum and maximum quantity, refill, cancellation, drip-feed and the review state.

## Services per platform

| Platform | Services |
|---|---:|
| Telegram | 576 |
| Instagram | 199 |
| Website traffic | 188 |
| YouTube | 126 |
| Twitter / X | 77 |
| TikTok | 76 |
| Facebook | 65 |
| Spotify | 26 |
| WhatsApp | 12 |
| LinkedIn | 3 |
| Twitch | 3 |
| Threads | 1 |
| Other (Kick, VK, crypto traffic, test entries) | 70 |

The "Other" group is not a missing value: N1 Panel lists services such as Kick live-stream views, VKontakte and
cryptocurrency-niche traffic only in the service name, not in a platform category.

## Largest categories

| Category | Services |
|---|---:|
| New Services - Telegram Members | 75 |
| Telegram Members + Subscription Auto Views | 70 |
| Mobile Traffic from iPhone 15 | 54 |
| Telegram Reactions | 49 |
| Telegram PREMIUM Members | 43 |
| Telegram Targeted Members | 37 |
| Telegram Members [Guaranteed] | 33 |
| Cryptocurrency Niche Targeted Traffic | 33 |
| YouTube Views [RAV, GEO targeted] | 30 |
| Telegram PREMIUM + Mixed With Regular Members | 28 |
| YouTube Live Stream / Premiere | 25 |
| Telegram Targeted Views | 24 |
| Instagram Reels Views | 24 |
| YouTube Views [Guaranteed] | 24 |
| Telegram Reactions + Post Views | 23 |
| TikTok Likes | 23 |
| Instagram Followers [Guaranteed] | 22 |
| TikTok Livestream Views | 22 |
| South-Korean Targeted Traffic | 22 |
| Telegram PREMIUM Members (Targeted) | 21 |

## Service types returned

| Type | Services |
|---|---:|
| Default | 1,301 |
| Subscriptions | 96 |
| Custom Comments | 19 |
| Web Traffic | 3 |
| Mentions | 1 |
| Mentions User Followers | 1 |
| Mentions Hashtag | 1 |

## What N1 Panel does not return

The API returns only these fields per service: `service`, `name`, `type`, `category`, `rate`, `min`, `max`, `refill`,
`cancel`, `dripfeed`.

N1 Panel returns **no** description, delivery time, speed, target audience, account requirement or special
instruction. Those fields are stored and shown as "Not specified by provider". A refill period is only shown when the
service name states one (for example `[Refill 30D]`); it is read from the name, never guessed.

## Price rule

- Provider price is per 1,000 units, in US dollars.
- AuraBoost price per 1,000 = provider price x 1.15 (15% markup, stored in `providers.markup_percent`).
- Naira price = AuraBoost dollar price x `providers.fx_rate_to_ngn`.
- The markup is applied once, when the customer pays. The provider price is stored, never the marked-up price.
- A price change at N1 Panel is recorded in history and reported to the admin; it never overwrites an approved or
  published service's wording or review state.

## Import rules

- Import creates rows with `approved = false`, `enabled = false`, `is_published = false`. Nothing is for sale.
- A service that N1 Panel stops listing is flagged `unavailable`; it is never deleted, and a live product is switched off.
- The daily provider catalogue job skips N1 Panel, so the review step cannot be bypassed.
