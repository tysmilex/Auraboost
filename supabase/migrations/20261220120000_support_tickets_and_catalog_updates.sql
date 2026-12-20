-- AuraBoost — support tickets and provider-driven catalogue updates.
--
-- 1. Support tickets: a customer opens a ticket with a category, subject,
--    optional order reference and first message, then replies in the same
--    thread. Browser roles have no table privileges; all reads and writes go
--    through authenticated server functions that always filter by user id.
-- 2. Catalogue updates: a customer-facing feed of new services, price changes,
--    updates and removals coming from the upstream provider catalogue. A trigger
--    on provider_services records an entry whenever a sync or an admin publish
--    changes a live service, so every provider sync surfaces updates
--    automatically without extra code in each sync job.

create table if not exists public.support_tickets (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  reference   text not null unique,
  category    text not null check (category in ('order', 'payment', 'account', 'service', 'refund', 'other')),
  subject     text not null check (char_length(subject) between 3 and 160),
  order_id    text,
  status      text not null default 'open' check (status in ('open', 'answered', 'closed')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists support_tickets_user_idx
  on public.support_tickets (user_id, updated_at desc);

create table if not exists public.support_ticket_messages (
  id           uuid primary key default gen_random_uuid(),
  ticket_id    uuid not null references public.support_tickets(id) on delete cascade,
  user_id      uuid references auth.users(id) on delete set null,
  author_role  text not null check (author_role in ('customer', 'support')),
  body         text not null check (char_length(body) between 1 and 5000),
  created_at   timestamptz not null default now()
);

create index if not exists support_ticket_messages_ticket_idx
  on public.support_ticket_messages (ticket_id, created_at asc);

alter table public.support_tickets enable row level security;
alter table public.support_ticket_messages enable row level security;

revoke all on table public.support_tickets from anon, authenticated;
revoke all on table public.support_ticket_messages from anon, authenticated;
grant all on table public.support_tickets to service_role;
grant all on table public.support_ticket_messages to service_role;

comment on table public.support_tickets is 'Customer support tickets. Read and written through authenticated server functions.';
comment on table public.support_ticket_messages is 'Messages on a support ticket. author_role support is written by the support team.';

create table if not exists public.catalog_updates (
  id           bigserial primary key,
  provider     text not null,
  kind         text not null check (kind in ('new_service', 'price_change', 'service_update', 'removed')),
  service_id   text,
  service_name text not null,
  platform     text,
  category     text,
  summary      text not null,
  details      jsonb not null default '{}'::jsonb,
  visible      boolean not null default true,
  created_at   timestamptz not null default now()
);

create index if not exists catalog_updates_created_idx
  on public.catalog_updates (created_at desc);
create index if not exists catalog_updates_platform_idx
  on public.catalog_updates (platform, created_at desc);

alter table public.catalog_updates enable row level security;
revoke all on table public.catalog_updates from anon, authenticated;
grant all on table public.catalog_updates to service_role;
grant usage, select on sequence public.catalog_updates_id_seq to service_role;

comment on table public.catalog_updates is 'Customer-facing feed of provider catalogue changes. Raw supplier cost stays in details and is never returned to customers.';

-- One helper that appends a feed entry when a live provider service changes.
-- Only public facts are put in the summary; supplier cost stays internal.
create or replace function public.record_catalog_update()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_name text;
begin
  v_name := coalesce(nullif(btrim(new.name), ''), 'Service ' || new.service_id);

  if tg_op = 'INSERT' then
    if coalesce(new.is_published, false) then
      insert into public.catalog_updates (provider, kind, service_id, service_name, platform, category, summary, details)
      values (new.provider, 'new_service', new.service_id, v_name, new.platform, new.category,
        'New service added to the catalogue', jsonb_build_object('published', true));
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    -- A service goes live for customers.
    if coalesce(new.is_published, false) and not coalesce(old.is_published, false) then
      insert into public.catalog_updates (provider, kind, service_id, service_name, platform, category, summary, details)
      values (new.provider, 'new_service', new.service_id, v_name, new.platform, new.category,
        'New service added to the catalogue', jsonb_build_object('published', true));
      return new;
    end if;

    -- A live service changes its supplier price.
    if coalesce(new.is_published, false) and new.cost_per_1k is distinct from old.cost_per_1k then
      insert into public.catalog_updates (provider, kind, service_id, service_name, platform, category, summary, details)
      values (new.provider, 'price_change', new.service_id, v_name, new.platform, new.category,
        'Price updated', jsonb_build_object('old_cost', old.cost_per_1k, 'new_cost', new.cost_per_1k));
    end if;

    -- A live service changes its name, limits or refill terms.
    if coalesce(new.is_published, false) and coalesce(old.is_published, false)
       and (new.name is distinct from old.name
         or new.min_order is distinct from old.min_order
         or new.max_order is distinct from old.max_order
         or new.refill is distinct from old.refill
         or new.delivery_time is distinct from old.delivery_time) then
      insert into public.catalog_updates (provider, kind, service_id, service_name, platform, category, summary, details)
      values (new.provider, 'service_update', new.service_id, v_name, new.platform, new.category,
        'Service details updated', jsonb_build_object('min_order', new.min_order, 'max_order', new.max_order));
    end if;

    -- A live service is withdrawn upstream.
    if new.availability = 'unavailable' and coalesce(old.availability, '') <> 'unavailable'
       and coalesce(old.is_published, false) then
      insert into public.catalog_updates (provider, kind, service_id, service_name, platform, category, summary, details)
      values (new.provider, 'removed', new.service_id, v_name, new.platform, new.category,
        'Service removed from the catalogue', jsonb_build_object('availability', 'unavailable'));
    end if;
  end if;

  return new;
end;
$function$;

revoke all on function public.record_catalog_update() from public, anon, authenticated;

drop trigger if exists trg_catalog_update on public.provider_services;
create trigger trg_catalog_update
  after insert or update on public.provider_services
  for each row execute function public.record_catalog_update();
