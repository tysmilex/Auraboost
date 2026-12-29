-- Fix admin wallet adjustments: the CASE expression returns text, which Postgres
-- cannot assign to the public.txn_type enum column without an explicit cast.
-- Without this, "Apply wallet adjustment" in the customer investigation panel fails
-- with: column "type" is of type txn_type but expression is of type text.

CREATE OR REPLACE FUNCTION public.admin_adjust_wallet(
  p_admin_id uuid,
  p_user_id uuid,
  p_amount numeric,
  p_reason text
)
RETURNS wallets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE v_wallet public.wallets%ROWTYPE;
BEGIN
  IF NOT public.has_role(p_admin_id, 'admin') THEN RAISE EXCEPTION 'Admin only'; END IF;
  IF p_reason IS NULL OR length(trim(p_reason)) < 3 THEN RAISE EXCEPTION 'Reason required'; END IF;
  INSERT INTO public.wallets (user_id, balance) VALUES (p_user_id, GREATEST(p_amount, 0))
    ON CONFLICT (user_id) DO UPDATE SET balance = public.wallets.balance + p_amount, updated_at = now()
    RETURNING * INTO v_wallet;
  IF v_wallet.balance < 0 THEN RAISE EXCEPTION 'Adjustment would make balance negative'; END IF;
  INSERT INTO public.transactions (user_id, type, amount, description)
    VALUES (
      p_user_id,
      (CASE WHEN p_amount >= 0 THEN 'credit' ELSE 'debit' END)::public.txn_type,
      abs(p_amount),
      'Admin adjustment: ' || p_reason
    );
  INSERT INTO public.admin_audit_log (admin_id, action, entity_type, entity_id, details)
    VALUES (p_admin_id, 'wallet_adjust', 'user', p_user_id::text,
      jsonb_build_object('amount', p_amount, 'reason', p_reason, 'new_balance', v_wallet.balance));
  RETURN v_wallet;
END $function$;
