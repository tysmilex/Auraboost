-- AuraBoost — cost-conscious customer loyalty programme.
--
-- Membership levels, eligible completed-order spending, badges and an audit
-- history. No cash, credits, free services or discounts are created here.
-- All writes happen through security-definer functions; browser roles have no
-- direct access to these tables.

create table if not exists public.loyalty_levels (
  code            text primary key,
  name            text not null,
  level_order     integer not null unique,
  min_spend_ngn   numeric(14,2) not null default 0 check (min_spend_ngn >= 0),
  color           text not null default '#FF6A00',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

insert into public.loyalty_levels (code, name, level_order, min_spend_ngn, color) values
  ('starter',  'Starter',  1, 0,        '#64748b'),
  ('bronze',   'Bronze',   2, 25000,    '#b45309'),
  ('silver',   'Silver',   3, 100000,   '#64748b'),
  ('gold',     'Gold',     4, 300000,   '#ca8a04'),
  ('platinum', 'Platinum', 5, 750000,   '#7c3aed'),
  ('diamond',  'Diamond',  6, 2000000,  '#0891b2')
on conflict (code) do nothing;

create table if not exists public.customer_loyalty (
  user_id                  uuid primary key references auth.users(id) on delete cascade,
  eligible_spend_ngn       numeric(14,2) not null default 0 check (eligible_spend_ngn >= 0),
  current_level_code       text not null references public.loyalty_levels(code) default 'starter',
  highest_level_code       text not null references public.loyalty_levels(code) default 'starter',
  last_upgrade_at          timestamptz,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

create table if not exists public.customer_loyalty_badges (
  id          bigserial primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  badge_code  text not null,
  awarded_at  timestamptz not null default now(),
  metadata    jsonb not null default '{}'::jsonb,
  unique (user_id, badge_code)
);

create index if not exists customer_loyalty_badges_user_idx
  on public.customer_loyalty_badges (user_id, awarded_at desc);

create table if not exists public.loyalty_events (
  id          bigserial primary key,
  user_id     uuid references auth.users(id) on delete cascade,
  event_type  text not null,
  level_code  text,
  badge_code  text,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists loyalty_events_user_idx
  on public.loyalty_events (user_id, created_at desc);

-- Lock the tables down: customers read through authenticated server functions.
alter table public.loyalty_levels enable row level security;
alter table public.customer_loyalty enable row level security;
alter table public.customer_loyalty_badges enable row level security;
alter table public.loyalty_events enable row level security;

revoke all on table public.loyalty_levels from anon, authenticated;
revoke all on table public.customer_loyalty from anon, authenticated;
revoke all on table public.customer_loyalty_badges from anon, authenticated;
revoke all on table public.loyalty_events from anon, authenticated;
grant all on table public.loyalty_levels to service_role;
grant all on table public.customer_loyalty to service_role;
grant all on table public.customer_loyalty_badges to service_role;
grant all on table public.loyalty_events to service_role;
grant usage, select on sequence public.customer_loyalty_badges_id_seq to service_role;
grant usage, select on sequence public.loyalty_events_id_seq to service_role;

-- Internal helpers: never callable directly by browser roles.
create or replace function public.loyalty_level_for_spend(p_spend numeric)
returns text
language sql
stable
set search_path to 'public'
as $function$
  select code
  from public.loyalty_levels
  where min_spend_ngn <= greatest(coalesce(p_spend, 0), 0)
  order by min_spend_ngn desc, level_order desc
  limit 1;
$function$;

create or replace function public.loyalty_recalculate_user(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_spend numeric(14,2) := 0;
  v_completed integer := 0;
  v_months integer := 0;
  v_account_age_days integer := 0;
  v_old public.customer_loyalty%rowtype;
  v_has_old boolean := false;
  v_old_order integer := 0;
  v_new_code text := 'starter';
  v_new_order integer := 1;
  v_high_code text := 'starter';
  v_high_order integer := 1;
  v_last_upgrade timestamptz := null;
  v_now timestamptz := now();
  v_badge text;
  v_inserted integer;
  v_badges text[] := array[]::text[];
  v_level record;
begin
  if p_user_id is null then
    return jsonb_build_object('ok', false, 'reason', 'missing_user');
  end if;

  -- The account may already be gone when an order is deleted by cascade.
  select greatest(0, floor(extract(epoch from (v_now - u.created_at)) / 86400))::integer
    into v_account_age_days
  from auth.users u where u.id = p_user_id;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'user_not_found');
  end if;

  -- Eligible spending = completed orders minus any refunded part.
  -- Pending, processing, cancelled, failed and fully refunded orders count 0.
  select
    coalesce(sum(greatest(o.price - coalesce(o.refunded_amount, 0), 0)), 0),
    count(*) filter (where o.price > coalesce(o.refunded_amount, 0)),
    count(distinct date_trunc('month', o.created_at)) filter (where o.price > coalesce(o.refunded_amount, 0))
  into v_spend, v_completed, v_months
  from public.orders o
  where o.user_id = p_user_id
    and o.status = 'completed';

  select * into v_old from public.customer_loyalty where user_id = p_user_id for update;
  v_has_old := found;
  if v_has_old then
    select level_order into v_old_order from public.loyalty_levels where code = v_old.current_level_code;
    v_old_order := coalesce(v_old_order, 1);
    v_last_upgrade := v_old.last_upgrade_at;
  end if;

  select code, level_order into v_new_code, v_new_order
  from public.loyalty_levels
  where min_spend_ngn <= v_spend
  order by min_spend_ngn desc, level_order desc
  limit 1;
  v_new_code := coalesce(v_new_code, 'starter');
  v_new_order := coalesce(v_new_order, 1);

  if v_has_old then
    select code, level_order into v_high_code, v_high_order
    from public.loyalty_levels
    where code = v_old.highest_level_code;
    v_high_code := coalesce(v_high_code, 'starter');
    v_high_order := coalesce(v_high_order, 1);
  end if;
  if v_new_order > v_high_order then
    v_high_order := v_new_order;
    v_high_code := v_new_code;
  end if;

  -- Record an upgrade only when the level actually rises, or a new customer
  -- starts above Starter. This keeps history and the latest-upgrade date honest.
  if (v_has_old and v_new_order > v_old_order) or (not v_has_old and v_new_order > 1) then
    v_last_upgrade := v_now;
    insert into public.loyalty_events (user_id, event_type, level_code, details)
    values (p_user_id, 'level_upgrade', v_new_code,
      jsonb_build_object('from', case when v_has_old then v_old.current_level_code else null end, 'to', v_new_code, 'spend_ngn', v_spend));
  elsif v_has_old and v_new_order < v_old_order then
    insert into public.loyalty_events (user_id, event_type, level_code, details)
    values (p_user_id, 'level_adjusted', v_new_code,
      jsonb_build_object('from', v_old.current_level_code, 'to', v_new_code, 'spend_ngn', v_spend));
  end if;

  insert into public.customer_loyalty
    (user_id, eligible_spend_ngn, current_level_code, highest_level_code, last_upgrade_at, updated_at)
  values (p_user_id, v_spend, v_new_code, v_high_code, v_last_upgrade, v_now)
  on conflict (user_id) do update set
    eligible_spend_ngn = excluded.eligible_spend_ngn,
    current_level_code = excluded.current_level_code,
    highest_level_code = excluded.highest_level_code,
    last_upgrade_at = excluded.last_upgrade_at,
    updated_at = excluded.updated_at;

  -- Badges are awarded once and stay visible. Each insert is audited.
  v_badges := array['starter'];
  for v_level in
    select code, level_order from public.loyalty_levels where level_order <= v_high_order order by level_order
  loop
    if not (v_level.code = any(v_badges)) then
      v_badges := array_append(v_badges, v_level.code);
    end if;
  end loop;
  if v_completed >= 1 then v_badges := array_append(v_badges, 'first_order'); end if;
  if v_completed >= 3 then v_badges := array_append(v_badges, 'repeat_customer'); end if;
  if v_completed >= 10 then v_badges := array_append(v_badges, 'orders_10'); end if;
  if v_months >= 3 then v_badges := array_append(v_badges, 'consistent_customer'); end if;
  if v_account_age_days >= 180 and v_completed >= 1 then v_badges := array_append(v_badges, 'long_term_customer'); end if;

  foreach v_badge in array v_badges loop
    insert into public.customer_loyalty_badges (user_id, badge_code, metadata)
    values (p_user_id, v_badge, jsonb_build_object('eligible_spend_ngn', v_spend, 'completed_orders', v_completed))
    on conflict (user_id, badge_code) do nothing
    returning 1 into v_inserted;
    if v_inserted is not null then
      insert into public.loyalty_events (user_id, event_type, badge_code, details)
      values (p_user_id, 'badge_awarded', v_badge, jsonb_build_object('eligible_spend_ngn', v_spend, 'completed_orders', v_completed));
      v_inserted := null;
    end if;
  end loop;

  return jsonb_build_object(
    'ok', true,
    'eligible_spend_ngn', v_spend,
    'completed_orders', v_completed,
    'active_months', v_months,
    'current_level', v_new_code,
    'highest_level', v_high_code
  );
end;
$function$;

create or replace function public.loyalty_recalculate_all()
returns integer
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_user uuid;
  v_count integer := 0;
begin
  for v_user in select id from auth.users loop
    perform public.loyalty_recalculate_user(v_user);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$function$;

-- Trigger helper: recalculate only when a field that affects loyalty changes.
create or replace function public.loyalty_order_changed()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if tg_op = 'DELETE' then
    perform public.loyalty_recalculate_user(old.user_id);
    return old;
  elsif tg_op = 'UPDATE' then
    if new.user_id is not distinct from old.user_id
       and new.status is not distinct from old.status
       and new.price is not distinct from old.price
       and new.refunded_amount is not distinct from old.refunded_amount then
      return new;
    end if;
    perform public.loyalty_recalculate_user(new.user_id);
    if old.user_id is distinct from new.user_id then
      perform public.loyalty_recalculate_user(old.user_id);
    end if;
    return new;
  else
    perform public.loyalty_recalculate_user(new.user_id);
    return new;
  end if;
end;
$function$;

drop trigger if exists trg_loyalty_order_changed on public.orders;
create trigger trg_loyalty_order_changed
  after insert or update or delete on public.orders
  for each row execute function public.loyalty_order_changed();

revoke all on function public.loyalty_level_for_spend(numeric) from public, anon, authenticated;
revoke all on function public.loyalty_recalculate_user(uuid) from public, anon, authenticated;
revoke all on function public.loyalty_recalculate_all() from public, anon, authenticated;
revoke all on function public.loyalty_order_changed() from public, anon, authenticated;
grant execute on function public.loyalty_level_for_spend(numeric) to service_role;
grant execute on function public.loyalty_recalculate_user(uuid) to service_role;
grant execute on function public.loyalty_recalculate_all() to service_role;
