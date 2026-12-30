# Deploying AuraBoost on Render + Supabase

## 1. Render service settings
| Setting | Value |
|---|---|
| Runtime | Node |
| Region | Frankfurt (closest to Nigeria and to the Supabase database) |
| Build command | `npm install --include=dev && npm run build` |
| Start command | `npm start` |
| Health check path | `/api/health` |
| Auto-Deploy | On, for `main` |
| Plan | Paid plan recommended for live use (the free plan sleeps when idle and slows timers). |

## 2. Environment variables (Render → Environment)
Public (set BEFORE the first build):
`NODE_VERSION=22`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`

Secret (set in Render only):
`SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET` (16+ characters, matches the Supabase Vault `cron_secret`).

**Not required on Render:**
- No supplier key is needed. N1 Panel is the only active supplier and its API key is stored in the server-only `provider_credentials` table via Admin → N1 Panel → save key.
- Paystack keys are optional at boot. Without `PAYSTACK_SECRET_KEY`, online funding stays off and the wallet shows an unavailable notice. Section 6 lists the three Paystack keys.
- Legacy `THEKCLAUT_API_KEY`, `ANTHROPIC_API_KEY` and Claude/Anthropic dependencies were removed.

## 2a. Configuration check
`GET /api/health` returns JSON and names missing variables without values:
- `200 {"ok":true,...}` — every required variable is set.
- `503 {"ok":false,"missing":[...]}` — the site cannot work until the value is set.
- `degraded` lists optional features that are off, such as timers without `CRON_SECRET`.
- `suppliers` lists each supplier, its active state, whether a credential is saved, and monitoring status (`connected`, `disconnected`, `authentication_failure`, `api_unavailable`, `sync_failure`, `credentials_missing`).
- `paystack` reports `enabled`, `mode` (`inactive`, `test` or `live`), `publicKeyConfigured`, `webhookSigningSecretConfigured`, `webhookVerification` and the live callback/webhook URLs.

`VITE_*` values are baked in at **build** time. If one is added after a deploy, redeploy; health reports that as a warning.

## 3. Supabase login settings (Supabase dashboard → Authentication)
- **URL Configuration:** Site URL = `https://auraboost.online`, plus `/auth` and `/reset-password` in Redirect URLs.
- **Providers → Google:** Google client ID and secret, with Supabase's callback URL as an authorised redirect.
- **Email:** signup uses a 6-digit code, so the Confirm-signup template must show `{{ .Token }}`. Use your own SMTP sender for real customers.
- **Backups:** see `docs/BACKUP-RECOVERY.md`. The current plan has no automatic backups, PITR or branching; use `scripts/supabase-backup.mjs` and the GitHub Actions workflow.

## 4. Control panel and first admin
Control panel: **https://auraboost.online/control-panel** (same Render service and Supabase database as the customer website). No extra DNS record is needed for this address.

Optional custom admin domain: **https://admin.auraboost.online**.
If you want this extra address, add this Render custom domain on the Auraboost service:
- Type: `CNAME`
- Name: `admin`
- Target: `auraboost.onrender.com`
- Proxy status in Cloudflare: **DNS only** (grey cloud) until Render verifies the domain and issues HTTPS. Do not add an `A` or `AAAA` record for `admin`.

After the CNAME spreads, the Render custom domain becomes verified and HTTPS is issued automatically. `GET /api/health` remains available on both hosts.

How the hosts behave:
- `https://auraboost.online/control-panel` opens the admin sign-in/control panel directly. The old `/admin` path redirects to `/control-panel` on the same host.
- `https://admin.auraboost.online/` opens the same admin sign-in/control panel when that optional domain is configured. Customer pages on the admin host redirect to the control panel; sign-out returns to the admin sign-in page.
- Optional environment variable if the admin hostname changes: `ADMIN_HOSTNAMES` (comma-separated extra admin hostnames).

First admin: sign up on the customer site, confirm the email, then run `docs/make-first-admin.sql` in the Supabase SQL editor. Only accounts with the `admin` role can enter the admin website; every admin server function checks that role on the server.

Customer investigation: in the admin website open **Customers**, search by email, name, user ID or order ID, then open **Investigate**. The drawer shows account metadata, wallet balance, recognised spend, refunds, orders with supplier status and profit, wallet transactions, deposits, Paystack attempts and support tickets. It never returns passwords, access tokens, refresh tokens or raw authentication metadata.

## 5. Background timers
The timers in the database read the site address and password from Supabase Vault (`site_url`, `cron_secret`). Make sure `site_url = https://auraboost.online` and Render's `CRON_SECRET` equals the Vault `cron_secret`.

## 6. Paystack live wallet funding
Set these in Render → Auraboost → Environment:
- `PAYSTACK_SECRET_KEY` = Paystack Live Secret Key (`sk_live_...`). Server only. Never put it in Git or the browser.
- `PAYSTACK_PUBLIC_KEY` = Paystack Live Public Key (`pk_live_...`). Safe for the browser.
- `PAYSTACK_WEBHOOK_SECRET` = Paystack Dashboard → Developers → API configuration → Webhook signing secret (`whsec_...`).

Paystack Live Mode dashboard URLs:
- Callback URL: `https://auraboost.online/api/paystack/callback`
- Webhook URL: `https://auraboost.online/api/paystack/webhook`

The old `https://auraboost.online/api/public/hooks/paystack` URL still works as an alias.

How the money flow works:
1. The wallet page asks the server to start a payment. The server saves the payment row, then calls Paystack Initialize.
2. Paystack sends the customer to its checkout page.
3. Paystack redirects back to `/api/paystack/callback?reference=...`. The server verifies the reference with Paystack and settles it.
4. Paystack also sends `charge.success` to `/api/paystack/webhook`. The webhook checks the signature on the raw body, verifies the transaction with Paystack, then settles it.
5. `settle_paystack_payment` checks status, amount, currency and the customer, and credits the wallet once. A unique reference index stops duplicate credits.

Check `GET /api/health` after deploy. `paystack.mode` must be `live`, `publicKeyConfigured` and `webhookSigningSecretConfigured` must be true.

Test with a small live top-up and one small SMM order before announcing that online funding is ready.

## 7. N1 Panel and pricing
N1 Panel is the only supplier. Pricing: supplier USD price per 1,000 × daily USD→NGN rate × 1.20 (20% markup). Change markup or refresh the rate in the admin website → Catalog → Markup. The customer price is computed in `public.customer_price_per_1k` and charged from the wallet in `place_product_order`.

## 8. Sales and profit recognition
All reports use the shared rule in `src/lib/financials.ts`:
- Completed orders count as sales, less any refunded amount; supplier cost is deducted for actual profit.
- Partial orders count only the delivered share. Supplier cost is matched to the delivered share.
- Pending, processing, cancelled, failed and fully refunded orders count ₦0 sales and ₦0 profit.
- Orders with zero successful delivery always count ₦0.
- Orders with no saved supplier cost show `not recorded` and are left out of profit instead of being counted as free.
- Deposit processing fees (Paystack 1.5%) are shown separately and subtracted once to give net profit.

Migrations:
- `20261229100000_order_status_partial.sql` adds the `partial` order status.
- `20261229100500_correct_historical_order_statuses.sql` corrects old completed rows that were fully or partly refunded without deleting orders, transactions or payments.
- `20261229110000_fix_admin_adjust_wallet_txn_type.sql` fixes the admin wallet-adjustment function so manual credits and debits from customer investigation succeed and record a wallet transaction.

Supplier status sync (`src/lib/order-status-sync.ts`) maps N1 Panel Completed, Canceled, Failed, Partial, Pending and In progress to AuraBoost statuses. Partial delivery refunds the undelivered share; zero delivery becomes failed with a full refund. A settled order is never reopened or credited twice by a stale supplier reply. If a refund fails, the order remains open so the next sync retries.
