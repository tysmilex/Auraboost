-- AuraBoost — N1 Panel catalogue: review states, specifications, price history
--
-- Everything here is additive. No customer, wallet, order or product row is changed.
-- Imported services stay hidden from customers until an administrator publishes them.

-- 1. Two descriptions: the provider's own text stays untouched, we add ours.
alter table public.provider_services add column if not exists customer_description text;

-- 2. The four review states. Imported (row exists) -> approved -> enabled -> published.
alter table public.provider_services add column if not exists approved boolean not null default false;
alter table public.provider_services add column if not exists approved_at timestamptz;
alter table public.provider_services add column if not exists approved_by uuid;
alter table public.provider_services add column if not exists enabled boolean not null default false;

-- 3. Availability. A service that disappears upstream is flagged, never deleted.
alter table public.provider_services add column if not exists availability text not null default 'available';
alter table public.provider_services add column if not exists unavailable_at timestamptz;
alter table public.provider_services add column if not exists last_seen_at timestamptz;

-- 4. Service specifications. Empty means "the provider did not supply this".
alter table public.provider_services add column if not exists start_time text;
alter table public.provider_services add column if not exists delivery_time text;
alter table public.provider_services add column if not exists delivery_speed text;
alter table public.provider_services add column if not exists retention text;
alter table public.provider_services add column if not exists drop_info text;
alter table public.provider_services add column if not exists refill_days integer;
alter table public.provider_services add column if not exists dripfeed boolean not null default false;
alter table public.provider_services add column if not exists custom_fields jsonb not null default '{}'::jsonb;

-- 5. Change detection.
alter table public.provider_services add column if not exists provider_fingerprint text;
alter table public.provider_services add column if not exists previous_cost_per_1k numeric;
alter table public.provider_services add column if not exists price_changed_at timestamptz;

create index if not exists provider_services_provider_platform_idx
  on public.provider_services (provider, platform);
create index if not exists provider_services_review_idx
  on public.provider_services (provider, approved, enabled, is_published);
create index if not exists provider_services_service_id_idx
  on public.provider_services (provider, service_id);

-- 6. Every provider price change is kept, so old prices can be compared.
create table if not exists public.provider_service_price_history (
  id             bigserial primary key,
  provider       text not null,
  service_id     text not null,
  service_name   text,
  old_cost       numeric,
  new_cost       numeric not null,
  currency       text not null default 'USD',
  change_percent numeric,
  detected_at    timestamptz not null default now()
);

create index if not exists price_history_lookup_idx
  on public.provider_service_price_history (provider, service_id, detected_at desc);

alter table public.provider_service_price_history enable row level security;
revoke all on table public.provider_service_price_history from anon, authenticated;
grant all on table public.provider_service_price_history to service_role;

-- 7. Alerts for administrators (new service, price change, service removed).
create table if not exists public.catalogue_alerts (
  id          bigserial primary key,
  provider    text not null,
  kind        text not null,
  service_id  text,
  service_name text,
  details     jsonb not null default '{}'::jsonb,
  seen        boolean not null default false,
  created_at  timestamptz not null default now()
);

create index if not exists catalogue_alerts_open_idx
  on public.catalogue_alerts (provider, seen, created_at desc);

alter table public.catalogue_alerts enable row level security;
revoke all on table public.catalogue_alerts from anon, authenticated;
grant all on table public.catalogue_alerts to service_role;

-- 8. The N1 Panel provider row. The API key is never stored here. The server reads it
--    from the N1PANEL_API_KEY environment variable (Render, or the chat secrets).
insert into public.providers (code, name, api_url, is_active, currency, markup_percent, fx_auto, api_key_env)
values ('n1panel', 'N1 Panel', 'https://n1panel.com/api/v2', true, 'USD', 0.25, false, 'N1PANEL_API_KEY')
on conflict (code) do update
  set api_url = excluded.api_url,
      currency = excluded.currency,
      -- 25% is the standard rule for every N1 Panel service.
      markup_percent = 0.25,
      markup_percent_high = null,
      markup_threshold_ngn = null,
      api_key_env = 'N1PANEL_API_KEY',
      name = excluded.name;

comment on column public.provider_services.customer_description is 'AuraBoost wording shown to customers. Never overwritten by a provider sync.';
comment on column public.provider_services.approved is 'Set by an administrator after review. Survives every sync.';
comment on column public.provider_services.enabled is 'Administrator allows selling. Survives every sync.';
