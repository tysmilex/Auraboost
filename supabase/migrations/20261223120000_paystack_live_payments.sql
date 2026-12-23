-- Paystack live wallet funding.
--
-- Every checkout starts as a row here with the exact NGN amount and the
-- authenticated customer. A wallet is credited only by settle_paystack_payment,
-- which checks the Paystack-verified status, amount and currency against this
-- row and can credit one reference only once.

CREATE TABLE IF NOT EXISTS public.paystack_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reference TEXT NOT NULL UNIQUE,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  amount_kobo BIGINT NOT NULL CHECK (amount_kobo > 0),
  currency TEXT NOT NULL DEFAULT 'NGN' CHECK (currency = 'NGN'),
  customer_email TEXT,
  status TEXT NOT NULL DEFAULT 'initialized'
    CHECK (status IN ('initialized', 'pending', 'success', 'failed', 'abandoned')),
  access_code TEXT,
  authorization_url TEXT,
  gateway_status TEXT,
  gateway_response TEXT,
  channel TEXT,
  paid_at TIMESTAMPTZ,
  verified_at TIMESTAMPTZ,
  credited_at TIMESTAMPTZ,
  funding_request_id UUID REFERENCES public.funding_requests(id),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS paystack_payments_user_idx
  ON public.paystack_payments (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS paystack_payments_status_idx
  ON public.paystack_payments (status, created_at DESC);
CREATE INDEX IF NOT EXISTS paystack_payments_created_idx
  ON public.paystack_payments (created_at DESC);

ALTER TABLE public.paystack_payments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.paystack_payments FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.paystack_payments TO authenticated;
GRANT ALL ON public.paystack_payments TO service_role;

DROP POLICY IF EXISTS "users read own paystack payments" ON public.paystack_payments;
CREATE POLICY "users read own paystack payments" ON public.paystack_payments
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.settle_paystack_payment(
  p_reference TEXT,
  p_gateway_status TEXT,
  p_gateway_amount_kobo BIGINT,
  p_currency TEXT,
  p_channel TEXT DEFAULT NULL,
  p_gateway_response TEXT DEFAULT NULL,
  p_paid_at TIMESTAMPTZ DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pay public.paystack_payments%ROWTYPE;
  v_fr public.funding_requests%ROWTYPE;
  v_status TEXT := lower(COALESCE(p_gateway_status, ''));
  v_currency TEXT := upper(COALESCE(p_currency, ''));
BEGIN
  IF p_reference IS NULL OR length(trim(p_reference)) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'credited', false, 'code', 'reference_required');
  END IF;

  -- Serialise every attempt for this reference (callback, webhook, retries).
  SELECT * INTO v_pay
    FROM public.paystack_payments
   WHERE reference = p_reference
   FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'credited', false, 'code', 'not_found', 'reference', p_reference);
  END IF;

  -- One payment can credit one wallet exactly once.
  IF v_pay.status = 'success' AND v_pay.credited_at IS NOT NULL THEN
    RETURN jsonb_build_object(
      'ok', true, 'credited', false, 'already_credited', true, 'status', 'success',
      'amount', v_pay.amount, 'user_id', v_pay.user_id, 'reference', v_pay.reference
    );
  END IF;

  IF v_status <> 'success' THEN
    IF v_status IN ('failed', 'abandoned', 'reversed') THEN
      UPDATE public.paystack_payments
         SET status = CASE WHEN v_status = 'abandoned' THEN 'abandoned' ELSE 'failed' END,
             gateway_status = v_status,
             gateway_response = COALESCE(p_gateway_response, gateway_response),
             channel = COALESCE(p_channel, channel),
             verified_at = now(),
             updated_at = now(),
             metadata = COALESCE(metadata, '{}'::jsonb) || COALESCE(p_metadata, '{}'::jsonb)
       WHERE id = v_pay.id;
      RETURN jsonb_build_object(
        'ok', true, 'credited', false, 'status', CASE WHEN v_status = 'abandoned' THEN 'abandoned' ELSE 'failed' END,
        'gateway_status', v_status, 'amount', v_pay.amount, 'user_id', v_pay.user_id, 'reference', v_pay.reference
      );
    END IF;

    UPDATE public.paystack_payments
       SET status = CASE WHEN status = 'initialized' THEN 'pending' ELSE status END,
           gateway_status = v_status,
           gateway_response = COALESCE(p_gateway_response, gateway_response),
           channel = COALESCE(p_channel, channel),
           verified_at = now(),
           updated_at = now()
     WHERE id = v_pay.id;
    RETURN jsonb_build_object(
      'ok', true, 'credited', false, 'status', 'pending', 'gateway_status', v_status,
      'amount', v_pay.amount, 'user_id', v_pay.user_id, 'reference', v_pay.reference
    );
  END IF;

  IF v_currency <> v_pay.currency THEN
    UPDATE public.paystack_payments
       SET status = 'failed', gateway_status = v_status,
           gateway_response = 'Currency mismatch: expected ' || v_pay.currency || ', got ' || COALESCE(v_currency, '(none)'),
           verified_at = now(), updated_at = now()
     WHERE id = v_pay.id;
    RETURN jsonb_build_object(
      'ok', false, 'credited', false, 'code', 'currency_mismatch', 'status', 'failed',
      'amount', v_pay.amount, 'user_id', v_pay.user_id, 'reference', v_pay.reference
    );
  END IF;

  IF p_gateway_amount_kobo IS NULL OR p_gateway_amount_kobo <> v_pay.amount_kobo THEN
    UPDATE public.paystack_payments
       SET status = 'failed', gateway_status = v_status,
           gateway_response = 'Amount mismatch: expected ' || v_pay.amount_kobo || ' kobo, got ' || COALESCE(p_gateway_amount_kobo::TEXT, '(none)'),
           verified_at = now(), updated_at = now()
     WHERE id = v_pay.id;
    RETURN jsonb_build_object(
      'ok', false, 'credited', false, 'code', 'amount_mismatch', 'status', 'failed',
      'amount', v_pay.amount, 'user_id', v_pay.user_id, 'reference', v_pay.reference
    );
  END IF;

  -- The unique index on funding_requests(reference) is a second lock against
  -- double credits. A reference that is already in funding_requests is not
  -- credited again.
  INSERT INTO public.funding_requests (user_id, method, amount, reference, status, reviewed_at, notes)
  VALUES (v_pay.user_id, 'paystack', v_pay.amount, v_pay.reference, 'approved', now(), 'Auto-credited via Paystack')
  ON CONFLICT (reference) WHERE method = 'paystack' AND reference IS NOT NULL DO NOTHING
  RETURNING * INTO v_fr;

  IF NOT FOUND THEN
    SELECT * INTO v_fr
      FROM public.funding_requests
     WHERE method = 'paystack' AND reference = v_pay.reference
     LIMIT 1;
    UPDATE public.paystack_payments
       SET status = 'success',
           gateway_status = v_status,
           gateway_response = COALESCE(p_gateway_response, gateway_response),
           channel = COALESCE(p_channel, channel),
           paid_at = COALESCE(p_paid_at, paid_at),
           verified_at = now(),
           credited_at = COALESCE(credited_at, now()),
           funding_request_id = COALESCE(funding_request_id, v_fr.id),
           metadata = COALESCE(metadata, '{}'::jsonb) || COALESCE(p_metadata, '{}'::jsonb),
           updated_at = now()
     WHERE id = v_pay.id;
    RETURN jsonb_build_object(
      'ok', true, 'credited', false, 'already_credited', true, 'status', 'success',
      'amount', v_pay.amount, 'user_id', v_pay.user_id, 'reference', v_pay.reference
    );
  END IF;

  INSERT INTO public.wallets (user_id, balance)
  VALUES (v_pay.user_id, v_pay.amount)
  ON CONFLICT (user_id) DO UPDATE
    SET balance = public.wallets.balance + EXCLUDED.balance, updated_at = now();

  INSERT INTO public.transactions (user_id, type, amount, description, related_funding_id)
  VALUES (v_pay.user_id, 'credit', v_pay.amount,
          'Wallet funding via Paystack (' || v_pay.reference || ')', v_fr.id);

  UPDATE public.paystack_payments
     SET status = 'success',
         gateway_status = v_status,
         gateway_response = COALESCE(p_gateway_response, gateway_response),
         channel = COALESCE(p_channel, channel),
         paid_at = COALESCE(p_paid_at, paid_at),
         verified_at = now(),
         credited_at = now(),
         funding_request_id = v_fr.id,
         metadata = COALESCE(metadata, '{}'::jsonb) || COALESCE(p_metadata, '{}'::jsonb),
         updated_at = now()
   WHERE id = v_pay.id;

  RETURN jsonb_build_object(
    'ok', true, 'credited', true, 'already_credited', false, 'status', 'success',
    'amount', v_pay.amount, 'user_id', v_pay.user_id, 'reference', v_pay.reference
  );
END;
$$;

REVOKE ALL ON FUNCTION public.settle_paystack_payment(TEXT, TEXT, BIGINT, TEXT, TEXT, TEXT, TIMESTAMPTZ, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_paystack_payment(TEXT, TEXT, BIGINT, TEXT, TEXT, TEXT, TIMESTAMPTZ, JSONB) TO service_role;
