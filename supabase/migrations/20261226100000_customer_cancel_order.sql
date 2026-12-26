-- Customer self-service cancellation for orders that have not started at the supplier.
-- The server function checks the supplier status before it calls this function.
-- This function is repeat-safe: it locks the order row, refuses any order that is
-- not pending or processing, and uses refund_order_to_total so a second call can
-- never credit the wallet twice.

CREATE OR REPLACE FUNCTION public.customer_cancel_order(
  p_order_id uuid,
  p_user_id uuid,
  p_provider_status text DEFAULT NULL,
  p_note text DEFAULT NULL
) RETURNS public.orders
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_note text;
  v_message text := 'You cancelled this order. The order amount was returned to your wallet.';
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO v_order
    FROM public.orders
   WHERE id = p_order_id AND user_id = p_user_id
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found';
  END IF;

  IF v_order.status::text NOT IN ('pending', 'processing') THEN
    IF v_order.status::text = 'cancelled' THEN
      RAISE EXCEPTION 'This order is already cancelled';
    ELSIF v_order.status::text = 'completed' THEN
      RAISE EXCEPTION 'This order is already completed and cannot be cancelled';
    ELSIF v_order.status::text = 'failed' THEN
      RAISE EXCEPTION 'This order already failed. Any refund was returned to your wallet';
    ELSIF v_order.status::text = 'refunded' THEN
      RAISE EXCEPTION 'This order was already refunded';
    ELSE
      RAISE EXCEPTION 'This order cannot be cancelled';
    END IF;
  END IF;

  IF v_order.refunded_amount >= v_order.price AND v_order.price > 0 THEN
    RAISE EXCEPTION 'This order has already been refunded';
  END IF;

  PERFORM public.refund_order_to_total(
    v_order.id,
    v_order.price,
    'Refund: order cancelled by customer',
    'cancelled'::public.order_status
  );

  v_note := COALESCE(
    NULLIF(trim(p_note), ''),
    'Customer cancelled order at ' || to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') || '. Refund: wallet.'
  );

  UPDATE public.orders
     SET provider_status = COALESCE(NULLIF(trim(p_provider_status), ''), provider_status),
         error_message = v_message,
         customer_message = v_message,
         admin_notes = CASE
           WHEN admin_notes IS NULL OR trim(admin_notes) = '' THEN v_note
           ELSE admin_notes || E'\n' || v_note
         END,
         updated_at = now()
   WHERE id = v_order.id;

  INSERT INTO public.admin_audit_log (admin_id, action, entity_type, entity_id, details)
  VALUES (
    p_user_id,
    'customer_cancel_order',
    'order',
    v_order.id::text,
    jsonb_build_object(
      'refunded_amount', v_order.price,
      'refund_method', 'wallet',
      'provider', v_order.provider,
      'provider_order_id', v_order.provider_order_id,
      'provider_status', p_provider_status,
      'note', v_note
    )
  );

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id;
  RETURN v_order;
END $$;

REVOKE ALL ON FUNCTION public.customer_cancel_order(uuid, uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.customer_cancel_order(uuid, uuid, text, text) FROM anon;
REVOKE ALL ON FUNCTION public.customer_cancel_order(uuid, uuid, text, text) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.customer_cancel_order(uuid, uuid, text, text) TO service_role;
