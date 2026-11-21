# Boost Camp (Engageflow) — SMM reseller panel

Customers fund a wallet (Paystack) and buy social-media services. Orders are sent automatically to
supplier panels (TheKclaut, N1Panel). Admins manage everything from `/control-panel`.

**Stack:** React 19 + TanStack Start (Vite 8, Tailwind 4) · Supabase (database + login) · Paystack · hosted on Render.
This project runs on its own. It no longer needs Lovable.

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
See `.env.example`. The ones starting with `VITE_` are baked into the website **while it builds**, so they must be
set before the build. Secrets (service key, Paystack key, supplier keys, `CRON_SECRET`) go only in Render's
dashboard, never in Git.

## Hand-over and working together
Read `docs/COLLAB.md` (how the agents share work), then `docs/HANDOFF.md` (status), `docs/TASKS.md` (task board) and `docs/REVIEW-LOG.md`.

## Deploying and going live
Follow `docs/DEPLOY-RENDER.md`.

## Folders
- `src/routes` pages and server endpoints · `src/lib` server functions and helpers · `src/components` UI
- `supabase/migrations` + `drizzle/migrations` original database history (from Lovable)
- `supabase/hardening` security fixes applied on top of that history
- `docs` deploy guide, SQL templates, and Lovable-era planning notes

## Pricing rules
TheKclaut (Naira): supplier price below ₦5,000 per 1,000 → +20%; ₦5,000 and above → +13%.
N1Panel (US dollars): +25%, at the market dollar rate updated every day. Details in `docs/DEPLOY-RENDER.md`. Run `npm test` for the pricing and rate tests.
