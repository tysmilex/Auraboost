-- Pricing rules + automatic daily dollar rate. Already applied to the new Supabase project "boostcamp".
-- Rules:
--   TheKclaut (Naira): supplier price per 1,000 below N5,000 -> +20%;  N5,000 and above -> +13%
--   N1Panel (US dollars): +25% on everything, converted at the daily market dollar rate

ALTER TABLE public.providers
  ADD COLUMN IF NOT EXISTS markup_percent_high numeric(6,4),
  ADD COLUMN IF NOT EXISTS markup_threshold_ngn numeric(14,2),
  ADD COLUMN IF NOT EXISTS fx_auto boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS fx_updated_at timestamptz,
  ADD COLUMN IF NOT EXISTS fx_source text;

ALTER TABLE public.providers ADD CONSTRAINT providers_tier_pair_check CHECK (
  (markup_threshold_ngn IS NULL AND markup_percent_high IS NULL)
  OR (markup_threshold_ngn > 0 AND markup_percent_high >= 0)
);

-- ONE place that decides the customer price per 1,000 (before any per-product override).
CREATE OR REPLACE FUNCTION public.customer_price_per_1k(p_provider text, p_cost_per_1k numeric)
RETURNS numeric
LANGUAGE plpgsql STABLE SET search_path = public AS $$
DECLARE
  v_markup numeric; v_high numeric; v_thr numeric; v_cur text; v_fx numeric;
  v_cost_ngn numeric; v_m numeric;
BEGIN
  SELECT markup_percent, markup_percent_high, markup_threshold_ngn, currency, fx_rate_to_ngn
    INTO v_markup, v_high, v_thr, v_cur, v_fx
    FROM public.providers WHERE code = p_provider;
  IF v_markup IS NULL THEN
    SELECT COALESCE(markup_percent, 0.20) INTO v_markup FROM public.app_settings WHERE id = 1;
  END IF;
  v_markup := COALESCE(v_markup, 0.20);
  v_cur := COALESCE(v_cur, 'NGN');
  v_fx := COALESCE(v_fx, 1);

  v_cost_ngn := CASE WHEN upper(v_cur) = 'NGN' THEN p_cost_per_1k ELSE p_cost_per_1k * v_fx END;
  v_m := CASE WHEN v_thr IS NOT NULL AND v_high IS NOT NULL AND v_cost_ngn >= v_thr THEN v_high ELSE v_markup END;
  RETURN ROUND(v_cost_ngn * (1 + v_m), 4);
END $$;
REVOKE ALL ON FUNCTION public.customer_price_per_1k(text, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.customer_price_per_1k(text, numeric) TO service_role;

-- Keep a cost the order already carries (place_product_order now records the true Naira cost).
-- The old trigger multiplied a Naira cost by the dollar rate, which broke profit reports.
CREATE OR REPLACE FUNCTION public.set_order_provider_cost() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_price_usd numeric;
  v_fx numeric;
BEGIN
  IF NEW.provider_cost_ngn IS NOT NULL THEN RETURN NEW; END IF;
  SELECT provider_price_usd INTO v_price_usd FROM public.services WHERE id = NEW.service_id;
  SELECT fx_rate_ngn_per_usd INTO v_fx FROM public.app_settings WHERE id = 1;
  IF v_price_usd IS NOT NULL AND v_fx IS NOT NULL THEN
    NEW.provider_cost_ngn := ROUND((v_price_usd * NEW.quantity / 1000.0) * v_fx, 2);
  END IF;
  RETURN NEW;
END $$;

-- place_product_order now uses customer_price_per_1k and records the real Naira cost
CREATE OR REPLACE FUNCTION public.place_product_order(p_user_id uuid, p_product_id uuid, p_link text, p_quantity integer)
 RETURNS orders
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_product public.products%ROWTYPE;
  v_ps public.provider_services%ROWTYPE;
  v_currency TEXT;
  v_fx NUMERIC;
  v_cost_ngn NUMERIC(14,4);
  v_price_per_1k NUMERIC(14,4);
  v_price NUMERIC(14,2);
  v_balance NUMERIC(14,2);
  v_order public.orders%ROWTYPE;
  v_service_uuid UUID;
BEGIN
  IF p_user_id IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_link IS NULL OR length(trim(p_link)) < 5 THEN RAISE EXCEPTION 'A valid link is required'; END IF;
  IF p_quantity IS NULL OR p_quantity <= 0 THEN RAISE EXCEPTION 'Invalid quantity'; END IF;

  SELECT * INTO v_product FROM public.products WHERE id = p_product_id AND is_active = true;
  IF NOT FOUND THEN RAISE EXCEPTION 'Product not available'; END IF;
  IF v_product.provider_service_id IS NULL OR length(trim(v_product.provider_service_id)) = 0 THEN
    RAISE EXCEPTION 'Product is missing provider_service_id; order blocked';
  END IF;

  SELECT * INTO v_ps FROM public.provider_services
    WHERE provider = v_product.provider AND service_id = v_product.provider_service_id;
  IF NOT FOUND THEN
    UPDATE public.products SET is_active = false, disabled_reason = 'Provider service no longer exists' WHERE id = v_product.id;
    RAISE EXCEPTION 'Product mapping is stale; please try again later';
  END IF;

  IF p_quantity < v_ps.min_order OR p_quantity > v_ps.max_order THEN
    RAISE EXCEPTION 'Quantity must be between % and %', v_ps.min_order, v_ps.max_order;
  END IF;

  SELECT COALESCE(p.currency, 'NGN'), COALESCE(p.fx_rate_to_ngn, 1)
    INTO v_currency, v_fx
    FROM public.providers p WHERE p.code = v_product.provider;
  v_currency := COALESCE(v_currency, 'NGN');
  v_fx := COALESCE(v_fx, 1);
  IF upper(v_currency) = 'NGN' THEN v_cost_ngn := v_ps.cost_per_1k; ELSE v_cost_ngn := v_ps.cost_per_1k * v_fx; END IF;

  IF v_product.price_override_per_1k IS NOT NULL THEN
    v_price_per_1k := v_product.price_override_per_1k;
  ELSE
    v_price_per_1k := public.customer_price_per_1k(v_product.provider, v_ps.cost_per_1k);
  END IF;
  v_price := ROUND(v_price_per_1k * p_quantity / 1000.0, 2);

  SELECT balance INTO v_balance FROM public.wallets WHERE user_id = p_user_id FOR UPDATE;
  IF v_balance IS NULL THEN
    INSERT INTO public.wallets (user_id) VALUES (p_user_id);
    v_balance := 0;
  END IF;
  IF v_balance < v_price THEN RAISE EXCEPTION 'Insufficient wallet balance. Please fund your account.'; END IF;

  SELECT id INTO v_service_uuid FROM public.services
    WHERE provider = v_product.provider AND provider_service_id = v_product.provider_service_id LIMIT 1;
  IF v_service_uuid IS NULL THEN
    INSERT INTO public.services (platform, name, description, category, price_per_unit, min_quantity, max_quantity,
      provider, provider_service_id, provider_price_usd, price_is_manual, is_active)
    VALUES (v_product.platform, v_product.display_name, v_product.description, v_product.category,
      ROUND(v_price_per_1k / 1000.0, 4), v_ps.min_order, v_ps.max_order,
      v_product.provider, v_product.provider_service_id, v_ps.cost_per_1k, false, false)
    RETURNING id INTO v_service_uuid;
  END IF;

  INSERT INTO public.orders (user_id, service_id, product_id, provider_service_id_snapshot,
    link, quantity, price, provider, provider_cost_ngn)
  VALUES (p_user_id, v_service_uuid, v_product.id, v_product.provider_service_id,
    p_link, p_quantity, v_price, v_product.provider, ROUND(v_cost_ngn * p_quantity / 1000.0, 2))
  RETURNING * INTO v_order;

  UPDATE public.wallets SET balance = balance - v_price, updated_at = now() WHERE user_id = p_user_id;
  INSERT INTO public.transactions (user_id, type, amount, description, related_order_id)
    VALUES (p_user_id, 'debit', v_price, v_product.platform || ' — ' || v_product.display_name || ' x' || p_quantity, v_order.id);
  RETURN v_order;
END $function$;
REVOKE ALL ON FUNCTION public.place_product_order(uuid, uuid, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.place_product_order(uuid, uuid, text, integer) TO service_role;

-- Your pricing rules
UPDATE public.providers SET
  currency = 'NGN', fx_rate_to_ngn = 1, fx_auto = false,
  markup_percent = 0.20, markup_percent_high = 0.13, markup_threshold_ngn = 5000
WHERE code = 'thekclaut';

UPDATE public.providers SET
  currency = 'USD', fx_rate_to_ngn = 1344.4702, fx_auto = true,
  fx_updated_at = now(), fx_source = 'initial value: currency-api 2026-11-02',
  markup_percent = 0.25, markup_percent_high = NULL, markup_threshold_ngn = NULL
WHERE code = 'n1panel';

UPDATE public.app_settings SET fx_rate_ngn_per_usd = 1344.4702, fx_rate_updated_at = now() WHERE id = 1;
