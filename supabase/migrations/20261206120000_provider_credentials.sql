-- AuraBoost — provider management reset + server-side credential storage
--
-- Safe/non-destructive for customers, orders, wallets and transactions.
-- The only DELETE removes the two placeholder provider rows that shipped with the
-- project (thekclaut, n1panel). Those rows have no API key, no synced services,
-- no mapped products and no orders, and the guarded WHERE clause re-checks that.

-- 1. Credentials live in their own table, reachable only by the service role.
create table if not exists public.provider_credentials (
  provider_id uuid primary key references public.providers(id) on delete cascade,
  api_key     text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.provider_credentials enable row level security;
revoke all on table public.provider_credentials from anon, authenticated;
grant all on table public.provider_credentials to service_role;

-- 2. Provider metadata used by the admin UI.
alter table public.providers add column if not exists notes text;
alter table public.providers add column if not exists last_tested_at timestamptz;
alter table public.providers add column if not exists last_test_ok boolean;
alter table public.providers add column if not exists last_test_message text;
alter table public.providers add column if not exists services_synced_at timestamptz;
alter table public.providers alter column api_key_env drop not null;
alter table public.providers alter column markup_percent set default 0.2;

-- 3. Imported services stay unpublished until an admin publishes them.
alter table public.provider_services add column if not exists description text;
alter table public.provider_services add column if not exists is_published boolean not null default false;

-- 4. Drop legacy defaults that hard-coded one supplier.
alter table public.provider_services alter column provider drop default;
alter table public.products alter column provider drop default;

-- 5. Harden grants: all writes go through admin server functions.
revoke insert, update, delete on table public.providers from anon, authenticated;
revoke insert, update, delete on table public.provider_services from anon, authenticated;

-- 6. Remove the seeded placeholder providers (guarded: only if nothing depends on them).
delete from public.providers p
where p.code in ('thekclaut', 'n1panel')
  and not exists (select 1 from public.provider_services s where s.provider = p.code)
  and not exists (select 1 from public.products pr where pr.provider = p.code)
  and not exists (select 1 from public.orders o where o.provider = p.code);
