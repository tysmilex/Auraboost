-- AuraBoost — drip-feed ordering, N1 supplier monitoring fields and order guardrails.
-- Additive and non-destructive. Existing orders and balances are not changed.

-- 1. Supplier monitoring.
alter table public.providers add column if not exists last_success_at timestamptz;
alter table public.providers add column if not exists last_sync_status text;
alter table public.providers add column if not exists last_sync_message text;

-- N1 Panel is the single active supplier. Its API key is stored only in the
-- server-only provider_credentials table; no legacy environment name is needed.
update public.providers set api_key_env = null where code = 'n1panel';

-- Remove the retired TheKclaut placeholder only when nothing depends on it.
delete from public.providers p
where p.code = 'thekclaut'
  and not exists (select 1 from public.provider_services s where s.provider = p.code)
  and not exists (select 1 from public.products pr where pr.provider = p.code)
  and not exists (select 1 from public.orders o where o.provider = p.code);

-- 2. Drip-feed data on orders. Empty means a normal order.
alter table public.orders add column if not exists dripfeed boolean not null default false;
alter table public.orders add column if not exists dripfeed_runs integer;
alter table public.orders add column if not exists dripfeed_interval integer;
alter table public.orders add column if not exists dripfeed_batch_quantity integer;

-- 3. Replace the order RPC with a version that:
--    - refuses unavailable supplier services,
--    - accepts optional drip-feed configuration (runs = number of batches,
--      interval = minutes between batches),
--    - rejects drip-feed for a service the supplier did not flag as supporting it,
--    - keeps the existing wallet debit and price calculation unchanged.
-- The function is server-only and executable by service_role, as before.
drop function if exists public.place_product_order(uuid, uuid, text, integer);

create or replace function public.place_product_order(
  p_user_id uuid,
  p_product_id uuid,
  p_link text,
  p_quantity integer,
  p_dripfeed boolean default false,
  p_runs integer default null,
  p_interval integer default null
)
returns public.orders
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_product public.products%rowtype;
  v_ps public.provider_services%rowtype;
  v_markup numeric(6,4);
  v_currency text;
  v_fx numeric;
  v_cost_ngn numeric(14,4);
  v_price_per_1k numeric(14,4);
  v_price numeric(14,2);
  v_balance numeric(14,2);
  v_order public.orders%rowtype;
  v_service_uuid uuid;
  v_drip boolean := coalesce(p_dripfeed, false);
  v_runs integer := null;
  v_interval integer := null;
  v_batch integer := null;
begin
  if p_user_id is null then raise exception 'Not authenticated'; end if;
  if p_link is null or length(trim(p_link)) < 5 then raise exception 'A valid link is required'; end if;
  if p_quantity is null or p_quantity <= 0 then raise exception 'Invalid quantity'; end if;

  select * into v_product from public.products where id = p_product_id and is_active = true;
  if not found then raise exception 'Product not available'; end if;
  if v_product.provider_service_id is null or length(trim(v_product.provider_service_id)) = 0 then
    raise exception 'Product is missing provider_service_id; order blocked';
  end if;

  select * into v_ps from public.provider_services
    where provider = v_product.provider and service_id = v_product.provider_service_id;
  if not found then
    update public.products set is_active = false, disabled_reason = 'Provider service no longer exists' where id = v_product.id;
    raise exception 'Product mapping is stale; please try again later';
  end if;
  if coalesce(v_ps.availability, 'available') <> 'available' then
    raise exception 'This service is not available right now';
  end if;

  if p_quantity < v_ps.min_order or p_quantity > v_ps.max_order then
    raise exception 'Quantity must be between % and %', v_ps.min_order, v_ps.max_order;
  end if;

  if v_drip then
    if not coalesce(v_ps.dripfeed, false) then
      raise exception 'Drip-feed is not supported for this service';
    end if;
    if p_runs is null or p_interval is null then
      raise exception 'Drip-feed needs the number of batches and the interval';
    end if;
    if p_runs < 2 or p_runs > 100 then
      raise exception 'Drip-feed batches must be between 2 and 100';
    end if;
    if p_quantity % p_runs <> 0 then
      raise exception 'Total quantity must divide evenly across the batches';
    end if;
    if (p_quantity / p_runs) < 1 then
      raise exception 'Each drip-feed batch must contain at least 1 unit';
    end if;
    if p_interval < 1 or p_interval > 10080 then
      raise exception 'Drip-feed interval must be between 1 minute and 7 days';
    end if;
    v_runs := p_runs;
    v_interval := p_interval;
    v_batch := p_quantity / p_runs;
  else
    if p_runs is not null or p_interval is not null then
      raise exception 'Drip-feed settings were sent without enabling drip-feed';
    end if;
  end if;

  select p.markup_percent, p.currency, p.fx_rate_to_ngn
    into v_markup, v_currency, v_fx
    from public.providers p where p.code = v_product.provider;

  if v_markup is null then
    select coalesce(markup_percent, 0.20) into v_markup from public.app_settings where id = 1;
  end if;
  v_markup := coalesce(v_markup, 0.20);
  v_currency := coalesce(v_currency, 'NGN');
  v_fx := coalesce(v_fx, 1);

  if upper(v_currency) = 'NGN' then
    v_cost_ngn := v_ps.cost_per_1k;
  else
    v_cost_ngn := v_ps.cost_per_1k * v_fx;
  end if;

  if v_product.price_override_per_1k is not null then
    v_price_per_1k := v_product.price_override_per_1k;
  else
    v_price_per_1k := v_cost_ngn * (1 + v_markup);
  end if;
  v_price := round(v_price_per_1k * p_quantity / 1000.0, 2);

  select balance into v_balance from public.wallets where user_id = p_user_id for update;
  if v_balance is null then
    insert into public.wallets (user_id) values (p_user_id);
    v_balance := 0;
  end if;
  if v_balance < v_price then raise exception 'Insufficient wallet balance. Please fund your account.'; end if;

  select id into v_service_uuid from public.services
    where provider = v_product.provider and provider_service_id = v_product.provider_service_id limit 1;
  if v_service_uuid is null then
    insert into public.services (platform, name, description, category, price_per_unit, min_quantity, max_quantity,
      provider, provider_service_id, provider_price_usd, price_is_manual, is_active)
    values (v_product.platform, v_product.display_name, v_product.description, v_product.category,
      round(v_price_per_1k / 1000.0, 4), v_ps.min_order, v_ps.max_order,
      v_product.provider, v_product.provider_service_id, v_ps.cost_per_1k, false, false)
    returning id into v_service_uuid;
  end if;

  insert into public.orders (user_id, service_id, product_id, provider_service_id_snapshot,
    link, quantity, price, provider, provider_cost_ngn,
    dripfeed, dripfeed_runs, dripfeed_interval, dripfeed_batch_quantity)
  values (p_user_id, v_service_uuid, v_product.id, v_product.provider_service_id,
    p_link, p_quantity, v_price, v_product.provider,
    round(v_cost_ngn * p_quantity / 1000.0, 4),
    v_drip, v_runs, v_interval, v_batch)
  returning * into v_order;

  update public.wallets set balance = balance - v_price, updated_at = now() where user_id = p_user_id;
  insert into public.transactions (user_id, type, amount, description, related_order_id)
    values (p_user_id, 'debit', v_price, v_product.platform || ' - ' || v_product.display_name || ' x' || p_quantity, v_order.id);
  return v_order;
end $function$;

revoke all on function public.place_product_order(uuid, uuid, text, integer, boolean, integer, integer) from public, anon, authenticated;
grant execute on function public.place_product_order(uuid, uuid, text, integer, boolean, integer, integer) to service_role;
