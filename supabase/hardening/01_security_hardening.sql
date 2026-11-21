-- Applied on top of the original Lovable migrations (supabase/migrations + drizzle/migrations).
-- Already applied to the new Supabase project "boostcamp". Kept here as a record.

-- 1) Customers must NOT create orders straight from the browser. Orders are only created by the
--    server function place_product_order (which debits the wallet).
DROP POLICY IF EXISTS "users insert own orders" ON public.orders;
REVOKE INSERT ON public.orders FROM authenticated;

-- 2) No browser-side inserts into wallets or funding requests (only server code does that)
REVOKE INSERT ON public.wallets FROM authenticated;
DROP POLICY IF EXISTS "users create own funding" ON public.funding_requests;
REVOKE INSERT ON public.funding_requests FROM authenticated;

-- 3) A Paystack reference can only be credited once, even if two webhooks arrive at the same moment
CREATE UNIQUE INDEX funding_paystack_reference_unique
  ON public.funding_requests (reference)
  WHERE method = 'paystack' AND reference IS NOT NULL;

CREATE OR REPLACE FUNCTION public.credit_wallet_paystack(p_user_id uuid, p_amount numeric, p_reference text)
RETURNS public.funding_requests LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_fr public.funding_requests%ROWTYPE;
BEGIN
  IF p_reference IS NULL OR length(trim(p_reference)) = 0 THEN RAISE EXCEPTION 'Reference required'; END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN RAISE EXCEPTION 'Invalid amount'; END IF;

  INSERT INTO public.funding_requests (user_id, method, amount, reference, status, reviewed_at, notes)
    VALUES (p_user_id, 'paystack', p_amount, p_reference, 'approved', now(), 'Auto-credited via Paystack')
    ON CONFLICT (reference) WHERE method = 'paystack' AND reference IS NOT NULL DO NOTHING
    RETURNING * INTO v_fr;

  IF NOT FOUND THEN
    SELECT * INTO v_fr FROM public.funding_requests WHERE method = 'paystack' AND reference = p_reference LIMIT 1;
    RETURN v_fr;
  END IF;

  INSERT INTO public.wallets (user_id, balance) VALUES (p_user_id, p_amount)
    ON CONFLICT (user_id) DO UPDATE SET balance = public.wallets.balance + EXCLUDED.balance, updated_at = now();
  INSERT INTO public.transactions (user_id, type, amount, description, related_funding_id)
    VALUES (p_user_id, 'credit', p_amount, 'Wallet funding via Paystack (' || p_reference || ')', v_fr.id);
  RETURN v_fr;
END;
$$;

-- 4) Banned or suspended customers cannot create orders
CREATE OR REPLACE FUNCTION public.block_inactive_customer_orders() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.customer_profiles WHERE user_id = NEW.user_id AND status <> 'active') THEN
    RAISE EXCEPTION 'This account is not allowed to place orders';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_block_inactive_customer_orders
  BEFORE INSERT ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.block_inactive_customer_orders();

-- 5) Provider key env-var names must look like *_API_KEY
ALTER TABLE public.providers
  ADD CONSTRAINT providers_api_key_env_format CHECK (api_key_env ~ '^[A-Z0-9_]+_API_KEY$');

-- 6) Safe, repeatable refunds: money moves in ONE locked step; running it twice never pays twice.
ALTER TABLE public.orders
  ADD COLUMN refunded_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (refunded_amount >= 0);

CREATE OR REPLACE FUNCTION public.refund_order_to_total(
  p_order_id uuid, p_target_total numeric, p_reason text, p_new_status public.order_status DEFAULT NULL
) RETURNS numeric
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_target numeric(14,2);
  v_delta numeric(14,2);
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;

  v_target := LEAST(GREATEST(ROUND(COALESCE(p_target_total, 0), 2), 0), v_order.price);
  v_delta := v_target - v_order.refunded_amount;

  IF v_delta > 0 THEN
    INSERT INTO public.wallets (user_id, balance) VALUES (v_order.user_id, v_delta)
      ON CONFLICT (user_id) DO UPDATE SET balance = public.wallets.balance + EXCLUDED.balance, updated_at = now();
    INSERT INTO public.transactions (user_id, type, amount, description, related_order_id)
      VALUES (v_order.user_id, 'credit', v_delta, COALESCE(NULLIF(trim(p_reason), ''), 'Order refund'), v_order.id);
    UPDATE public.orders SET refunded_amount = v_target, updated_at = now() WHERE id = v_order.id;
  ELSE
    v_delta := 0;
  END IF;

  IF p_new_status IS NOT NULL THEN
    UPDATE public.orders SET status = p_new_status, updated_at = now() WHERE id = v_order.id;
  END IF;
  RETURN v_delta;
END $$;
GRANT EXECUTE ON FUNCTION public.refund_order_to_total(uuid, numeric, text, public.order_status) TO service_role;

-- The old refund_order/partial_refund_order checked auth.uid(), which is empty when the server calls
-- them with the service key, so they always failed. Replaced by a version that takes the admin id.
DROP FUNCTION IF EXISTS public.refund_order(uuid, text);
DROP FUNCTION IF EXISTS public.partial_refund_order(uuid, numeric, text);

CREATE OR REPLACE FUNCTION public.admin_refund_order(p_admin_id uuid, p_order_id uuid, p_reason text, p_amount numeric DEFAULT NULL)
RETURNS public.orders
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_target numeric(14,2);
BEGIN
  IF p_admin_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_admin_id AND role = 'admin') THEN
    RAISE EXCEPTION 'Admin only';
  END IF;
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF v_order.refunded_amount >= v_order.price AND v_order.price > 0 THEN RAISE EXCEPTION 'Already refunded'; END IF;

  v_target := CASE WHEN p_amount IS NULL THEN v_order.price ELSE v_order.refunded_amount + p_amount END;
  IF p_amount IS NOT NULL AND (p_amount <= 0 OR v_target > v_order.price) THEN RAISE EXCEPTION 'Invalid refund amount'; END IF;

  PERFORM public.refund_order_to_total(
    p_order_id, v_target, 'Refund: ' || COALESCE(NULLIF(trim(p_reason), ''), 'admin refund'),
    CASE WHEN v_target >= v_order.price THEN 'refunded'::public.order_status ELSE NULL END
  );
  UPDATE public.orders
    SET error_message = COALESCE(error_message, '') || E'\nRefund: ' || COALESCE(p_reason, '')
    WHERE id = p_order_id;
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id;
  RETURN v_order;
END $$;
GRANT EXECUTE ON FUNCTION public.admin_refund_order(uuid, uuid, text, numeric) TO service_role;
