-- AuraBoost — marketplace currency preference and Pound Sterling rate.
--
-- 1. A signed-in customer can keep the currency they like to see prices in.
--    Only the new column is touched; the row and its status stay as they are.
-- 2. GBP gets a real starting rate from the public currency-api dataset
--    (date 2026-12-09, 1 USD = 0.76777921 GBP). The daily rate job updates it
--    from then on. USD is the base and always has a rate of 1.

alter table public.customer_profiles
  add column if not exists display_currency text not null default 'NGN';

alter table public.customer_profiles
  drop constraint if exists customer_profiles_display_currency_check;

alter table public.customer_profiles
  add constraint customer_profiles_display_currency_check
  check (display_currency in ('NGN', 'USD', 'GBP'));

comment on column public.customer_profiles.display_currency is
  'Currency the customer chose to see prices in. Display only; orders settle in Naira.';

insert into public.fx_rates (currency, rate_per_usd, source, is_manual, updated_at)
values ('GBP', 0.76777921, 'currency-api 2026-12-09 (starting rate)', false, now())
on conflict (currency) do nothing;
