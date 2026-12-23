# Boost Camp (Engageflow) — HAND-OVER FILE

**Read this first.** It is the shared memory for everyone working on this project (people and AI agents).
**Last updated:** 2026-11-06 (database clock) · **Author of this version:** Agent A. **Two agents now work on this project: read `docs/COLLAB.md` and `docs/TASKS.md` before anything else.**
**Rule for every agent:** at the end of your session, add an entry to the Changelog (section 11) and update sections 8–9. Never put passwords, keys or tokens in this file or in Git.

---
## 0. WHAT CHANGED SINCE THE FIRST VERSION OF THIS FILE (2026-11-06, newest facts win over older sections)
- **A second agent (Agent B) has been working** on the same Supabase project and Render account. Its code has NOT been seen by Agent A yet (task T-01). Rules for working together: `docs/COLLAB.md`; who does what: `docs/TASKS.md`; review results: `docs/REVIEW-LOG.md`.
- **Migration 09** (`09_customer_privacy_reliability_and_timers`, Agent B, 2026-11-04) is applied to the database:
  - `orders` is now fully **server-only**: `REVOKE ALL` from browsers (this REPLACES the safe-column grants for orders from hardening 04). Customer order lists must come from server functions. The policy "customers read services on their own orders" and the live-update publication for orders were removed.
  - new `orders` columns `submit_attempted_at`, `needs_review`, `customer_message` (stuck/failed order handling; behaviour lives in Agent B's code).
  - `place_product_order` now also: link 5–500 chars (trimmed), refuses service types needing extra input (`comment|mention|subscri|package|poll|invite|traffic|username|hashtag`), refuses orders that price to ₦0. Agent A's pricing and true-cost logic is kept.
  - **Timers:** 5 cron jobs call the site through `public.run_site_hook(path)`, which reads Supabase **Vault** secrets `site_url` and `cron_secret` (both now exist). Schedules (UTC): orders `*/5`, balances `*/30`, catalog `0 3`, services `30 3`, dollar rate `0 5`. See `docs/render-cron-setup.sql`.
- **Live Render site is still the OLD Lovable code** (commit ba400d5; last deploy 2026-11-04 by API, same commit). It has no `SUPABASE_SERVICE_ROLE_KEY`, so every timer call gets HTTP 500 "Missing SUPABASE_SERVICE_ROLE_KEY". Consequences: the product catalog is still empty (0 products), and the **dollar rate is stale** (still the 2 Nov starting value 1344.4702 because the daily rate job cannot succeed yet). Do NOT add the service key to Render until the NEW code is deployed (the old code's timer endpoints have no password).
- **Review result (R-001):** Agent B's database/timer work verified correct by Agent A (`tests/sql/db-regression.sql`); open findings F-1…F-6 are in `docs/REVIEW-LOG.md`.
- **Owner decisions of 2026-11-05/06 (plan):** sign-up/login must be username + email + password only, login by username or email, email code (OTP) with reliable redirect to the dashboard, **Google sign-up removed**; Paystack is for testing only (final gateway undecided); admin password changed as the LAST step before launch; uptime monitor later; GitHub upload only at the end (agents cannot reach GitHub).
- **Incident (Agent A):** a forgotten test cron job ran 468 times; removed. Rule added to COLLAB.md.
- The database clock showed **2026-11-06** (time between sessions can be days). Always check `select now()`.

---
## 1. What this is
An SMM (social-media marketing) reseller panel for Nigeria. Customers fund a wallet (Paystack) and buy services (followers, likes...).
Orders are sent automatically to **N1 Panel** (the single active supplier, prices in US dollars). The retired TheKclaut integration was removed.
Built in Lovable; being moved OFF Lovable to **Render (hosting) + Supabase (database + login)**. The owner (non-developer, Nigeria) works with several AI agents.

## 2. Where things live (no secrets here)
| Thing | Value |
|---|---|
| New Supabase project | `boostcamp`, ref `uziutxsyqibpjcafbihj`, Frankfurt (eu-central-1), https://uziutxsyqibpjcafbihj.supabase.co, free plan |
| Old Supabase (Lovable Cloud) | ref `xeldkebkdhdcjdlidizb` — NOT reachable by us, being abandoned. No real customers/data were ever there (project was unpublished). |
| Render | workspace "Toyo's workspace" (`tea-dbhppt7b9u1s73ffct7g`). Service `pumpsybooster` (`srv-dbioolbbc2fs73atlr10`) is **Oregon, free plan, running the OLD unfixed Lovable code (commit ba400d5)**. Plan: replace it with a new **Frankfurt** service built from the new repo. |
| GitHub | old repo `tysmilex/pumpsybooster` (private, Lovable-synced, contains Lovable leftovers). Plan: NEW private repo `boostcamp` with the new code (upload in parts; see "Upload" below). Our AI cannot reach GitHub; the owner uploads. |
| Lovable project | id `acffb03e-a104-404b-b6c3-c261d40c7fa3` (reference only) |
| Suppliers | N1 Panel (`n1panel`) only; API key stored in server-only `provider_credentials` and managed from Admin → N1 Panel |

## 3. Stack and commands
React 19 + TanStack Start (Vite 8, Tailwind 4), Nitro `node-server` build, Supabase JS, Paystack. Node 22.
```
npm ci --ignore-scripts        # install exactly from package-lock.json
npm run dev                    # http://localhost:8080
npm run build && npm start     # what Render runs (npm install --include=dev && npm run build, then npm start)
npm test                       # 20 automated tests (pricing rules, dollar-rate fetch + save)
npx tsc --noEmit -p tsconfig.json   # type-check: currently 0 errors
```
Lint (`npm run lint`) reports ~2.7k items, ~90% Prettier formatting + `no-explicit-any` inherited from the Lovable code. Not blocking.

## 4. Environment variables (names only — values go in Render's dashboard)
Public, needed at BUILD time: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, plus `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `NODE_VERSION=22`.
Secret: `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET` (16+ chars, used by the timers).
Paystack wallet funding uses `PAYSTACK_SECRET_KEY`, `PAYSTACK_PUBLIC_KEY` and `PAYSTACK_WEBHOOK_SECRET` (all optional at boot; the wallet shows an unavailable notice until the secret key is set). Live URLs: callback `/api/paystack/callback`, webhook `/api/paystack/webhook`. Legacy TheKclaut and Anthropic/Claude integrations were removed. See `.env.example` and `docs/DEPLOY-RENDER.md`.

## 5. Database (new Supabase project)
15 tables in `public` (user_roles, wallets, services [legacy], products, provider_services, providers, orders, transactions, funding_requests, customer_profiles, app_settings, admin_settings, admin_audit_log, webhook_events, provider_balance_cache). RLS is on for all.
**How it was built:** Lovable's 18 original migrations (`supabase/migrations`, `drizzle/migrations`) were replayed as merged migrations 01–06, then extra hardening. Records of what was applied on top of the original are in `supabase/hardening/01–04*.sql`:
- 01 security hardening (no browser order/wallet/funding inserts; one Paystack reference credits once; banned accounts cannot order; safe refunds `refund_order_to_total` / `admin_refund_order`)
- 02 all functions server-only (Supabase grants EXECUTE to everyone by default!)
- 03 tiered markup + daily dollar rate + `customer_price_per_1k()` + true Naira cost on orders
- 04 column-level privacy (browser cannot read supplier fields, private notes, real cost)
**Privilege model:** the website's server uses the service key. Browsers use the public key and may read only safe columns (see 04). Every money function is executable by `service_role` only.
**Not in the migrations (live only):** cron timers → `docs/render-cron-setup.sql` (fill in site URL + CRON_SECRET and run in the Supabase SQL editor). The old live DB also had a leftover test function `_fx_test` (not recreated, not needed).
**Auth state:** 1 real account exists: the owner's (`toyofrancis@gmail.com`, email confirmed). It was made **admin on 2026-11-03** (the only admin). To add another admin later use `docs/make-first-admin.sql`. The admin area is `/control-panel` (log in with email + password; the account was created by normal signup, so the password is whatever the owner set).

## 6. Business rules (do not change without the owner)
- **Pricing (per 1,000):** N1 Panel: **+15% on everything**, supplier USD price × daily dollar rate. A per-product `price_override_per_1k` beats the rule.
  Implemented twice, kept identical: SQL `public.customer_price_per_1k()` (what is CHARGED) and `src/lib/pricing.ts` (what is DISPLAYED). Change both + tests together. Settings live in the `providers` table and the admin screen Catalog → Markup.
- **Dollar rate:** `/api/public/hooks/sync-fx-rate` (daily timer) fetches USD→NGN (open dataset on jsDelivr, mirror on Cloudflare; the international market rate, ≈ official; street rate is ~3% higher), saves it to providers with `fx_auto=true`. Keeps the old rate if both sources fail; refuses a >15% jump (logs to `webhook_events`, provider `fx-rate`). Admin "Refresh now" button exists. Starting rate ₦1,344.4702 (2 Nov 2026).
- **Import tools never freeze prices** (they used to, with no dollar conversion).
- **Money safety:** all refunds go through `refund_order_to_total(order, target_total, reason, new_status)` (idempotent: repeating never pays twice). Wallet changes only via SQL functions.
- **Customers must never see:** supplier names, supplier service ids, real cost, markups, admin notes. Customer-visible text (order `error_message`, wallet descriptions) is generic; detail goes to `orders.admin_notes`.

## 7. Security rules — never reintroduce
1. No credentials in code. (The Lovable code had an admin email+password typed in `ensureSeedAdmin`; it was deleted. Treat the old admin password as leaked: change it wherever reused.)
2. The 5 background endpoints `/api/public/hooks/sync-*` require header `x-cron-secret` = `CRON_SECRET` (fail closed). Paystack webhook is verified by HMAC signature.
3. Customers cannot create orders from the browser; orders only come from `place_product_order` via the server.
4. `submitOrderToProvider` is admin-only. Order links with `javascript:`/`data:` etc. are rejected.
5. New SQL functions: ALWAYS `REVOKE ALL ... FROM PUBLIC, anon, authenticated` then grant to `service_role` (Supabase's default grants EXECUTE to everyone).
6. New columns holding private data: do NOT add them to the column lists in hardening 04.
7. Don't select `*` from `orders`, `customer_profiles`, `services` in browser code (column grants). Use server functions for admin data.

## 8. DONE
- Full audit of the Lovable export; migration plan; hosting target changed to Node server (`vite.config.ts` is now plain, no Lovable packages).
- All Lovable dependencies removed (Cloudflare build, Lovable Google sign-in → Supabase Google OAuth, Lovable AI gateway → own Anthropic key, MCP endpoint, error reporter, preview storage).
- New Supabase database built, hardened, tested (3 rounds of rolled-back SQL tests).
- Pricing rules + daily dollar rate + admin screen + tests (20 automated tests).
- Audit fixes: hidden admin password removed; sync endpoints protected; safe refunds; admin refund works; order search fixed; markups no longer sent to customers; supplier text hidden; customers see service names on their orders; old `/admin` page reads via server functions; type-check 0 errors; no secrets in browser bundle; no dead internal links.

## 9. NOT DONE / TO DO
**Needs the owner's decision**
- Customer support: the Support page says "open a ticket" but `/tickets` is a placeholder → build tickets or show WhatsApp/email.
- Terms page is a placeholder (needs refund policy, "drops" policy, etc.). No privacy page checked.
- Homepage claims are hard-coded: "Trusted by 264K+ creators", "4.3 Trustpilot", orders-today ticker → keep/remove.
- Placeholder pages: Affiliates, API, Child Panel, Mass Order, Request Service, Updates (+ Tickets, Terms). Which to build before launch?
**Blocked on deployment (needs the owner)**
- Upload code to a new GitHub repo; give Render access; create Frankfurt web service (build `npm install --include=dev && npm run build`, start `npm start`, health `/`); add secrets.
- Supabase Auth: Site URL + redirect URLs (`/auth`, `/reset-password`), Google provider (client id/secret), "Confirm signup" email template showing `{{ .Token }}` (6-digit code), real SMTP sender, leaked-password protection (plan permitting).
- Run `docs/render-cron-setup.sql`; set Paystack webhook to `https://SITE/api/public/hooks/paystack`; run catalog sync (Control Panel → Catalog) to fill products; real tests: signup, Google, small payment, order, refund, status sync.
- **Owner: change the admin password now** (see changelog 2026-11-03). Never put it in chat or files.
- Plans: Render Starter (~$7/mo, free plan sleeps after 15 min idle) and Supabase Pro (free pauses after 1 week idle; no backups) before real customers.
**Technical debt / known issues**
- Two admin areas: `/control-panel` (current) and old `/admin`; legacy `services` table still joined to orders (shim rows made by `place_product_order`).
- Old `/admin` can only mark orders completed/refunded (via audited actions); other status changes are in the Control Panel.
- Live order updates use a column-limited Realtime publication (REPLICA IDENTITY DEFAULT) — **not tested in a browser**.
- If a supplier call times out but actually succeeds, the order is refunded while the supplier still delivers (inherent; admin can check).
- Lint noise (~2.7k, mostly formatting). Prettier was applied only to files created in this migration.
**Never tested (needs real keys/browser):** Google login, signup emails, real Paystack payment, supplier API calls, cron timers, AI box, admin screens in a browser, Render deployment itself.

## 10. Working agreements
- Keep SQL (`customer_price_per_1k`) and `src/lib/pricing.ts` identical; run `npm test`.
- Any database change = apply it AND save the SQL in `supabase/hardening/NN_name.sql`; then re-run the Supabase security advisor.
- Before handing over: `npx tsc --noEmit`, `npm test`, `npm run build`; scan for secrets; update this file.
- Upload to GitHub is done by the owner in the browser (100 files max per upload) → keep a "parts" ZIP plan.

## 11. Changelog
- **2026-11-03 (Claude):** Migration, security, pricing and privacy work described above. Database migrations 01–08 applied to `boostcamp`. This file created.
- **2026-11-03 (Claude, later):** Owner confirmed `toyofrancis@gmail.com` is theirs; granted it the admin role in the database (no code change).
- **2026-11-06 (Agent A):** Reviewed Agent B's database/timer work (R-001), created COLLAB.md, TASKS.md, REVIEW-LOG.md, db-state-check.sql, tests/sql/db-regression.sql; section 0 added. No change to Agent B's work.
- **2026-11-03 (Claude, later):** Checked the admin account: email confirmed, no two-step login, login is email+password only (no one-time code). **The admin password equals the one that was typed into the old Lovable code, so it is exposed in Git history (and in chat). The owner must change it** (Account page → password, or "Forgot password"), then it is safe. Nothing was changed in the database for this.
