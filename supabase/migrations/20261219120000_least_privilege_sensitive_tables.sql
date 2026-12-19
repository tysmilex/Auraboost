-- Least-privilege grants for money tables.
-- Browser clients only read these tables. Orders, refunds, deposits and wallet
-- adjustments are written by server functions with the service role or by RPCs.
-- Row-level security already blocks customer writes, and this removes the
-- excess table privileges as a second layer.

revoke insert, update, delete on public.wallets from authenticated, anon;
revoke insert, update, delete on public.funding_requests from authenticated, anon;
revoke insert, update, delete on public.transactions from authenticated, anon;

-- The currency picker reads the saved display currency from the profile.
-- The column grant was missing, so the saved choice was never loaded on a
-- second device even though updates were allowed.
grant select (display_currency) on public.customer_profiles to authenticated;
