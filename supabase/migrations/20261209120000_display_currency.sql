-- AuraBoost — customer display currencies and exchange rates
--
-- Display only: no order, wallet or settlement value is written here.
-- Every rate means "how many units of this currency equal 1 US dollar".
-- A currency with no row (or a non-positive rate) is not offered to customers.

create table if not exists public.fx_rates (
  currency      text primary key,
  rate_per_usd  numeric not null check (rate_per_usd > 0),
  source        text,
  is_manual     boolean not null default false,
  updated_at    timestamptz not null default now()
);

alter table public.fx_rates enable row level security;
revoke all on table public.fx_rates from anon, authenticated;
grant all on table public.fx_rates to service_role;

-- Carry the Naira rate that is already in use, so nothing changes for NGN customers.
insert into public.fx_rates (currency, rate_per_usd, source, is_manual)
select 'NGN', fx_rate_ngn_per_usd, 'carried over from app_settings', false
from public.app_settings
where id = 1 and fx_rate_ngn_per_usd is not null and fx_rate_ngn_per_usd > 0
on conflict (currency) do nothing;

-- Display settings. Base currency is USD because the rates are USD based.
alter table public.app_settings add column if not exists display_base_currency text not null default 'USD';
alter table public.app_settings add column if not exists price_rounding text not null default 'nearest_cent';
alter table public.app_settings add column if not exists fx_auto_display boolean not null default true;

comment on table public.fx_rates is 'Display currency rates, USD based. Read only through server functions.';
