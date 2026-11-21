# Deploying Boost Camp on Render + Supabase

## 1. Render service settings
| Setting | Value |
|---|---|
| Runtime | Node |
| Region | Frankfurt (closest to Nigeria and to the Supabase database) |
| Build command | `npm install --include=dev && npm run build` |
| Start command | `npm start` |
| Health check path | `/` |
| Auto-Deploy | On, for the branch you deploy |
| Plan | Free for testing. Use a paid plan for live use (the free plan sleeps when idle and slows Paystack webhooks and timers). |

## 2. Environment variables (Render → Environment)
Public (set BEFORE the first build):
`NODE_VERSION=22`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`

Secret (type these into Render yourself):
`SUPABASE_SERVICE_ROLE_KEY`, `PAYSTACK_SECRET_KEY`, `THEKCLAUT_API_KEY`, `N1PANEL_API_KEY`, `CRON_SECRET`
(`CRON_SECRET`: invent a long random password, 16+ characters. You will use the same value in step 5.)

Optional: `ANTHROPIC_API_KEY` switches on the "Account access troubleshooter" on the Support page.

## 3. Supabase login settings (Supabase dashboard → Authentication)
- **URL Configuration:** Site URL = your Render/domain address. Add it to Redirect URLs, with `/auth` and `/reset-password`.
- **Providers → Google:** add your Google client ID and secret. In Google Cloud, add Supabase's callback URL as an authorised redirect.
- **Email:** the signup uses a 6-digit code, so the Confirm-signup email template must show `{{ .Token }}`.
  For real customers, set up your own email sender (SMTP). Supabase's built-in sender is only for testing.

## 4. First admin
Sign up on the site, confirm the email, then run `docs/make-first-admin.sql` in the Supabase SQL editor.
The admin area is at `/control-panel`.

## 5. Background timers
The 5 timers already exist in the database (Agent B, migration 09) and read the site address and password from Supabase Vault
(secrets `site_url`, `cron_secret`). Make sure the Vault `site_url` is the final site address and that **Render's `CRON_SECRET`
equals the Vault `cron_secret`** (copy it from Supabase: Integrations > Vault). See `docs/render-cron-setup.sql` for how to check them.

## 6. Paystack
In the Paystack dashboard, set the webhook address to `https://YOUR-SITE/api/public/hooks/paystack`.

## 7. Suppliers and pricing rules
The pricing rules are already saved in the database:
- **TheKclaut** (priced in Naira): supplier price per 1,000 **below ₦5,000 → +20%**, **₦5,000 and above → +13%**.
- **N1Panel** (priced in US dollars): **+25% on everything**, using the market dollar rate, which updates itself every day.

The customer price is worked out in one place (database function `customer_price_per_1k`), so the price a customer sees is
the price they are charged. You can change the percentages, the ₦5,000 tier price, or switch the automatic dollar rate off
in `/control-panel` → Catalog → Markup. "Refresh now" fetches the dollar rate immediately.

Dollar rate details: the daily job (step 5) fetches the international market rate (the same one Google shows). It is close
to the official Naira rate and usually a little below the street rate. If both free sources fail, the old rate stays. A jump
of more than 15% in one day is NOT applied; it is logged (webhook_events, provider "fx-rate") so you can check it.
A per-product price set by hand in Catalog → Products still overrides these rules for that product.
