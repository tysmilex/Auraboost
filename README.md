# AuraBoost — SMM reseller panel

Customers fund a wallet and buy social-media growth services. Orders are submitted automatically to **N1 Panel**, the single active supplier.

Administrators use the control panel at **https://auraboost.online/control-panel**. It runs in the same service, backend and Supabase database, so customer accounts, wallets, orders and transactions stay consistent. The optional admin address **https://admin.auraboost.online** also serves the panel when its DNS record is configured. On the main site, `/admin` opens `/control-panel`.

**Stack:** React 19 + TanStack Start (Vite 8, Tailwind 4) · Supabase (database + login) · hosted on Render.

## Run it on your computer
```bash
npm install
cp .env.example .env     # then fill in the values
npm run dev              # http://localhost:8080
```

## Build and start (what Render runs)
```bash
npm install --include=dev && npm run build
npm start                # runs .output/server/index.mjs
```

## Environment variables
See `.env.example`. The values starting with `VITE_` are baked into the website **while it builds**, so they must be set before the build. Server secrets (`SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`) go only in Render's dashboard, never in Git.

- **N1 Panel** is the only active supplier. Its API key is stored in the server-only `provider_credentials` table from Admin → N1 Panel. No supplier key is needed in Render.
- **Paystack** powers wallet funding. Set `PAYSTACK_SECRET_KEY`, `PAYSTACK_PUBLIC_KEY` and `PAYSTACK_WEBHOOK_SECRET` in Render. The wallet shows the payment form when the secret key is present and an honest unavailable notice when it is not.
- Legacy Anthropic/Claude and TheKclaut integrations were removed.

## Features
- Control panel with secure administrator login, dashboard, orders, customers, finance, N1 catalogue, providers, loyalty, audit log, alerts and settings. It opens at `/control-panel` on both the main website and the optional admin hostname.
- Customer investigation workspace: search by email, name, user ID or order ID; inspect account details (never passwords or tokens), order history, wallet balance, wallet transactions, deposits, Paystack attempts, support tickets and loyalty; adjust wallets and account status through authorised controls.
- One financial recognition rule everywhere: completed orders count as sales; refunds are excluded; partial orders count only delivered value; pending, processing, cancelled, failed and fully refunded orders count ₦0; supplier cost is matched to recognised sales.
- N1 Panel catalogue sync, pricing with configurable markup and daily USD→NGN rate, N1 service monitoring and catalogue checks.
- Standard and drip-feed ordering (only for supplier-flagged services), wallet accounting, supplier status synchronisation and refunds.
- Cost-conscious loyalty programme: membership levels Starter–Diamond, thresholds configurable by admins, eligible completed-order spend in NGN, automatic badges and audit history. No cash, wallet credits, free services or discounts.
- Backup script and guarded restore helper in `scripts/supabase-backup.mjs`; see `docs/BACKUP-RECOVERY.md`.

## Deploying
Follow `docs/DEPLOY-RENDER.md`. Pricing rules: N1 Panel supplier price in USD × daily dollar rate × 1.20 (20% markup). The control panel is served by the same Render service at `https://auraboost.online/control-panel`. The optional custom domain `admin.auraboost.online` uses the CNAME record described in `docs/DEPLOY-RENDER.md`. Run `npm test` for pricing, financial recognition, status sync, drip-feed, loyalty, order-link and environment tests.
