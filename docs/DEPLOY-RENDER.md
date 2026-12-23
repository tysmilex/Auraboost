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

## 4. First admin
Sign up on the site, confirm the email, then run `docs/make-first-admin.sql` in the Supabase SQL editor. Admin area: `/control-panel`.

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
N1 Panel is the only supplier. Pricing: supplier USD price per 1,000 × daily USD→NGN rate × 1.25 (25% markup). Change markup or refresh the rate in `/control-panel` → Catalog → Markup. The customer price is computed in `public.customer_price_per_1k` and charged from the wallet in `place_product_order`.
