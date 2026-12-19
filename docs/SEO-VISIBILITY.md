# AuraBoost SEO, Google Visibility and Brand Plan

Last checked: 18 December 2026.

This document records the audit findings, the changes prepared on the
`seo/google-visibility` branch, the keyword map, the 90-day plan and the manual
steps that still need account access. Verification and IndexNow commands are in
[SEARCH-VERIFICATION.md](./SEARCH-VERIFICATION.md).

## 1. Official identity

| Item | Value |
|---|---|
| Public brand name | AuraBoost |
| Alternative spelling | Aura Boost |
| Official URL | `https://auraboost.online/` |
| Preferred host | `auraboost.online` (apex, no `www`) |
| Old www host | `www.auraboost.online` — 301 to the apex host |
| Old Render host | `auraboost.onrender.com` — 301 to the apex host for GET and HEAD |
| Sitemap | `https://auraboost.online/sitemap.xml` |
| Robots file | `https://auraboost.online/robots.txt` |
| AI summary file | `https://auraboost.online/llms.txt` |
| Business category | Self-service social media marketing (SMM) panel |
| Public identity | AuraBoost is a brand for an individual operator. The site does not publish a private legal name or residential address, and it does not claim to be an incorporated company. |

## 2. Audit findings

### 2.1 What was already sound

- The public site has unique titles, meta descriptions, canonicals, Open Graph
  tags, one H1 per page and JSON-LD on all sitemap pages.
- Eight service landing pages exist for services in the live catalogue:
  `/smm-panel`, `/social-media-marketing-services`, Instagram followers, likes
  and views, TikTok followers and likes, and YouTube views.
- Seven original guides sit under `/learn`.
- `robots.txt` allows search crawlers and blocks private account, admin and API
  paths. It blocks model-training crawlers separately.
- Private pages (`/auth`, `/reset-password`, authenticated account pages and the
  admin area) use noindex and robots disallow rules.
- The fictional demo reviews were removed from the public homepage.
- The site does not invent ratings, reviews, awards, registration details or
  support promises.

### 2.2 Problems found and fixed on the branch

| Finding | Fix |
|---|---|
| Canonical URLs, sitemap, robots, `llms.txt` and IndexNow used `www.auraboost.online`, but the requested official site is `https://auraboost.online/`. | The branch changes the canonical host, sitemap, robots, `llms.txt`, Open Graph URLs, IndexNow script and structured data to the apex host. |
| The Render custom domain for the apex redirects to `www`. | The application now returns 301 from `www` to the apex host. The Render custom-domain redirect must be switched first; see section 6. |
| The old Render URL `https://auraboost.onrender.com/` returns HTTP 200 and serves a duplicate site. | The server returns 301 to the equivalent path on the apex for GET and HEAD. API POSTs are left alone so webhooks do not break. |
| `businessDefaults.website` still held `https://auraboost.onrender.com`. | Changed to `https://auraboost.online`. |
| No dedicated public page explained the full customer journey. | Added `/how-it-works` and linked it in the header, footer, homepage, About page, `llms.txt` and sitemap. |
| The FAQ did not answer several brand and AI-search questions. | Added supported answers about the platform, wallet, services, international use, platform affiliation and data protection. |
| The tutorials page said to use Paystack, while the live FAQ says online card payment is being reconnected. | Reworded the tutorial to match the live Add Funds state. |
| The About, Contact, Privacy and Terms text said a registered address would be published. | Removed that promise. The site now states that AuraBoost is the public brand name and that a private residential address is not published. |
| Organization and WebSite schema did not name the alternative spelling. | Added `alternateName: "Aura Boost"` and clarified the description. |
| Live responses had no security headers. | Added HSTS, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` and `Permissions-Policy`. |

### 2.3 Limits found during the audit

- Google Search Console is not connected to this environment. No property,
  indexing report, search performance, manual action or security issue can be
  inspected or changed here.
- Spaceship is not connected. DNS records can be read through public DNS, but
  they cannot be changed here. The existing records are:
  - `auraboost.online` A `216.24.57.1` (Render)
  - `www.auraboost.online` CNAME `auraboost.onrender.com`
  - `auraboost.online` TXT `google-site-verification=vurNE0Y2TmzbYapApiOYelDs1GZQQVoJ7W5gYZjf4g0`
  - Nameservers `launch1.spaceship.net` and `launch2.spaceship.net`
  - No MX record was found.
- Render's connected tools can list domains, verify domains, list deploys and
  read logs. They do not provide an update or delete custom-domain action.
  Render's API also has no custom-domain update endpoint. Changing which domain
  redirects therefore needs the Render dashboard.
- The old `pumpsybooster.onrender.com` host returns 404 and is not attached to
  the current Render service. It cannot be redirected from this repository.
- Supabase, Paystack, Bing Webmaster Tools and Google Search Console are not
  connected. The manual steps in section 6 cover the migration checks for those
  services.

### 2.4 Brand search finding

A search for `AuraBoost auraboost.online SMM panel` on 18 December 2026
returned an unrelated WooCommerce site at `auraboost.me` and an `aura.build`
page template. `auraboost.online` did not appear in those results.

That other site is not connected to AuraBoost and must not be described as a
partner or used for reviews or links. The gap is the reason to make the official
domain, name, description and schema consistent everywhere, verify the domain in
Google and Bing and publish content that answers real customer questions. Search
engines need time to learn which AuraBoost is the official one at
`auraboost.online`; no one can promise a specific ranking or AI summary.

### 2.5 Favicon and Google search results

The site had a complete orange brand mark in `/favicon.svg`, but the raster files
were small and the ICO held only one size. Google could also have kept an older
generic icon from its cache. The branch now renders the same official brand mark
as ICO sizes 16, 32 and 48, PNG sizes 16, 32, 48, 192 and 512, a 180 Apple touch
icon and the web manifest. The head links use the root `/favicon.ico` and clear
versioned URLs (`?v=3`). Every file returns 200 with the correct image type and
is allowed by `robots.txt`.

Google controls its icon cache. After the domain switch: open URL Inspection for
`https://auraboost.online/`, request indexing, and check the result again after a
few days. Do not promise that Google will show the new icon on a fixed date.

## 3. Keyword-to-page map

| Search topic | Main page | Supporting pages |
|---|---|---|
| AuraBoost, Aura Boost, AuraBoost online, AuraBoost website | `/` | `/about`, `/how-it-works`, `/llms.txt` |
| AuraBoost SMM panel, what is an SMM panel | `/smm-panel` | `/learn/what-is-an-smm-panel`, `/learn/how-to-choose-an-smm-panel` |
| AuraBoost social media marketing services | `/social-media-marketing-services` | `/learn/understanding-social-media-marketing-services` |
| How AuraBoost works, how to order on AuraBoost | `/how-it-works` | `/tutorials`, `/faq` |
| Buy Instagram followers | `/buy-instagram-followers` | `/learn/how-instagram-followers-services-work` |
| Buy Instagram likes | `/buy-instagram-likes` | `/learn/instagram-followers-vs-instagram-likes` |
| Buy Instagram views | `/buy-instagram-views` | `/learn/understanding-instagram-engagement` |
| Buy TikTok followers | `/buy-tiktok-followers` | `/faq`, `/how-it-works` |
| Buy TikTok likes | `/buy-tiktok-likes` | `/faq` |
| Buy YouTube views | `/buy-youtube-views` | `/faq`, `/how-it-works` |
| AuraBoost help, wallet, refunds, account questions | `/faq` | `/support`, `/contact`, `/tutorials` |
| AuraBoost policies | `/terms-of-service`, `/privacy-policy`, `/refund-policy`, `/acceptable-use-policy` | Footer links on every public page |

Branded searches come first. The generic service terms are competitive; the
service pages should be improved from real Search Console query data after
indexing starts.

## 4. Consistent brand descriptions

Use the same name, link and description on every real social profile. Do not
create profiles for networks the business will not maintain.

- **Brand name:** AuraBoost (Aura Boost)
- **Website:** `https://auraboost.online/`
- **Short description:** AuraBoost is a self-service SMM panel to buy social
  media followers, likes, views and engagement services from one dashboard.
- **Short bio (up to 150 characters):** AuraBoost is an SMM panel for social
  media followers, likes and views. Compare prices per 1,000 and track orders in
  one dashboard.
- **Long description:** AuraBoost is a social media marketing (SMM) panel for
  creators, brands and resellers. Customers create an account, add funds to a
  wallet, choose a service, paste a public link, set the quantity and track the
  order from pending to completed. AuraBoost never asks for social media
  passwords. It is an independent service and is not affiliated with Instagram,
  TikTok, YouTube or other social platforms.

Recommended profiles once real accounts exist: Instagram, Facebook, LinkedIn, X
and YouTube. Add each real profile URL to `sameAs` in the Organization schema
and to `socialDefaults` only after the profile is live.

## 5. 90-day SEO and brand plan

### Days 1–7: migration, verification and baseline

1. Switch the Render custom-domain redirect so the apex is primary and `www`
   redirects to the apex. See section 6.
2. Update Supabase Auth URLs and Paystack webhook URL for the apex host.
3. Merge and deploy the approved branch to `main`.
4. Test all redirects, pages, login, wallet, order flow and webhooks.
5. Verify `auraboost.online` in Google Search Console with the existing DNS TXT
   record. Submit `https://auraboost.online/sitemap.xml`. Request indexing for
   the homepage, `/how-it-works`, `/about`, `/faq` and the main service pages.
6. Import the property into Bing Webmaster Tools and submit the sitemap. Run
   the IndexNow script after Bing verification.
7. Record the baseline in Search Console: impressions, clicks, CTR, average
   position, indexed page count and branded queries.

### Days 8–30: make the site easy to understand

1. Check Search Console Page indexing and URL Inspection for errors. Fix real
   problems only.
2. Publish two useful guides per month, such as how to choose between follower
   services, how order statuses work, and how to read refill terms. Link each
   guide to one service page and the FAQ.
3. Create real social profiles using the descriptions in section 4. Keep the
   same website link and bio everywhere.
4. Ask satisfied customers for honest feedback through support follow-up. Never
   offer fake reviews, invented ratings or scripted testimonials.
5. Check weekly for 404s, broken internal links, sitemap errors and Core Web
   Vitals problems in Search Console.

### Days 31–60: strengthen the pages that already earn impressions

1. Export Search Console queries for the last 28 days.
2. Improve the title, description or answer content on pages with impressions
   but low clicks. Do not add hidden keyword lists.
3. Add internal links from guides to the most relevant service page.
4. Look for genuine mentions: business listings, creator communities, partner
   pages or editorial coverage. Do not buy spam links or publish fake news.
5. Review the FAQ and add only questions supported by real customer messages
   and current policies.

### Days 61–90: review, refresh and decide next content

1. Compare indexed pages, non-indexed pages, branded impressions, organic
   clicks, CTR and average position with the day-1 baseline.
2. Refresh the two best service pages and the two best guides with clearer
   answers and updated links.
3. Check whether AI search results and branded Google results show the correct
   name, URL and description. Record what changed; do not promise AI Overview
   inclusion.
4. Run `node scripts/seo-audit.mjs` against production and review any warnings.
5. Write a 90-day report and choose the next content topics from real queries,
   not guesses.

## 6. Manual steps before and after the domain switch

The apex cannot be the canonical host while Render redirects the apex to `www`.
The code on this branch adds an app-level redirect from `www` to the apex and
from `auraboost.onrender.com` to the apex. Deploy it only after the Render
redirect is reversed, or the two redirects will fight each other.

### 6.1 Render custom domains (do this first)

Render auto-adds an apex and `www` pair with one redirecting to the other. The
connected Render account shows:

- `auraboost.online` has `redirectForName: www.auraboost.online`
- `www.auraboost.online` has no redirect target

The connected tools cannot change this. In the Render Dashboard:

1. Open the **Auraboost** service → **Settings** → **Custom Domains**.
2. Remove both custom domains. Keep the DNS records at Spaceship unchanged.
3. Add `auraboost.online` first. Render should auto-add `www.auraboost.online`
   with a redirect to `auraboost.online`.
4. Verify both domains if Render asks. Wait for TLS to become active.
5. Confirm `https://auraboost.online/` returns the site and
   `https://www.auraboost.online/` redirects to it.
6. Only then merge and deploy the branch.

This briefly removes both custom domains while they are re-added. Do it when a
short interruption is acceptable. DNS records do not need to change.

### 6.2 Supabase Auth

Open the Supabase project `uziutxsyqibpjcafbihj` → Authentication → URL
Configuration.

- Set **Site URL** to `https://auraboost.online`.
- Add these **Redirect URLs**:
  - `https://auraboost.online/auth`
  - `https://auraboost.online/reset-password`
  - `https://auraboost.online/wallet`
- Keep the existing `www` and `onrender.com` entries until the migration is
  confirmed, then remove them only after login, signup, reset and Google sign-in
  all pass tests on the apex.

### 6.3 Supabase Vault timer address

The background timers call the site through the Vault secret `site_url`. Set it
to `https://auraboost.online` with no trailing slash. Check it in the Supabase
SQL editor:

```sql
select name, decrypted_secret
from vault.decrypted_secrets
where name in ('site_url');
```

Update it only if it still uses `www` or `onrender.com`. The webhook POSTs are
not redirected by the app, but using the apex avoids relying on old hosts.

### 6.4 Paystack webhook

Open the Paystack dashboard and check the webhook URL. It should be:

```text
https://auraboost.online/api/public/hooks/paystack
```

Also check any dashboard callback setting if one exists. The app builds its
payment callback from the page origin, so it will use the apex after the switch.
Do not change API keys.

### 6.5 Google Search Console

Follow [SEARCH-VERIFICATION.md](./SEARCH-VERIFICATION.md). Use the existing DNS
TXT record with a Domain property for `auraboost.online`. Submit
`https://auraboost.online/sitemap.xml`. After verification, inspect the
homepage, `/how-it-works`, `/about`, `/faq` and the service pages with URL
Inspection. Request indexing for the important pages and for the homepage again
after the favicon update. Google may keep an old favicon for days or weeks; check
Search Console later instead of assuming an immediate change. Guard against
indexing requests being reported as indexed pages; check the report later.

### 6.6 Bing and IndexNow

Import the verified Google Search Console property into Bing Webmaster Tools,
check that the sitemap is listed and submit it if it is missing. After Bing
verification, run:

```bash
node scripts/indexnow-submit.mjs
```

The script now uses `auraboost.online` as the host and key location.

## 7. Weekly monitoring checklist

Because Search Console is not connected here, export or read these manually
each week and compare with the previous week:

- Indexed pages and non-indexed pages.
- Search impressions, clicks, CTR and average position.
- Branded queries: `AuraBoost`, `Aura Boost`, `AuraBoost online`,
  `AuraBoost SMM panel`.
- Sitemap health and crawl errors.
- Manual actions and security issues.
- Core Web Vitals and mobile usability.
- `node scripts/seo-audit.mjs` result against production.

A weekly recurring task is not configured because this environment does not
create scheduled jobs without your approval.

## 8. Guardrails

- Do not invent reviews, ratings, customers, awards, registration details,
  addresses or partner claims.
- Do not publish the operator's private legal name or residential address.
- Do not buy spam links or publish fake news.
- Do not add hidden text or misleading structured data to chase AI Overviews.
- Sitemap submission and an indexing request are requests to crawl. Only Search
  Console can show whether Google indexed a page.
