-- AuraBoost — saved services and display currencies.
-- 1. A customer can save services to their account.
-- 2. The display currency list grows to eight currencies.
-- 3. Starting rates come from the public currency-api dataset for 2026-12-10.

create table if not exists public.marketplace_favourites (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create index if not exists marketplace_favourites_user_idx on public.marketplace_favourites (user_id, created_at desc);
alter table public.marketplace_favourites enable row level security;
revoke all on table public.marketplace_favourites from anon, authenticated;
grant select, insert, delete on table public.marketplace_favourites to authenticated;
grant all on table public.marketplace_favourites to service_role;

drop policy if exists "customers read own favourites" on public.marketplace_favourites;
create policy "customers read own favourites" on public.marketplace_favourites for select to authenticated using (auth.uid() = user_id);
drop policy if exists "customers add own favourites" on public.marketplace_favourites;
create policy "customers add own favourites" on public.marketplace_favourites for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "customers remove own favourites" on public.marketplace_favourites;
create policy "customers remove own favourites" on public.marketplace_favourites for delete to authenticated using (auth.uid() = user_id);

alter table public.customer_profiles drop constraint if exists customer_profiles_display_currency_check;
alter table public.customer_profiles add constraint customer_profiles_display_currency_check check (display_currency in ('NGN', 'USD', 'EUR', 'GBP', 'BRL', 'CNY', 'EGP', 'INR'));

insert into public.fx_rates (currency, rate_per_usd, source, is_manual, updated_at)
values
  ('NGN', 1376.23757668, 'currency-api 2026-12-10', false, now()),
  ('GBP', 0.76893934, 'currency-api 2026-12-10', false, now()),
  ('EUR', 0.92221011, 'currency-api 2026-12-10', false, now()),
  ('BRL', 5.72502967, 'currency-api 2026-12-10', false, now()),
  ('CNY', 6.67405808, 'currency-api 2026-12-10', false, now()),
  ('EGP', 54.24098753, 'currency-api 2026-12-10', false, now()),
  ('INR', 92.74908592, 'currency-api 2026-12-10', false, now())
on conflict (currency) do update set rate_per_usd = excluded.rate_per_usd, source = excluded.source, is_manual = false, updated_at = now();

comment on table public.marketplace_favourites is 'Services a signed-in customer saved in the New Order page. Display only.';
