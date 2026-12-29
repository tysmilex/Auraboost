-- AuraBoost — add the explicit partial order status.
-- A partial order delivered part of the quantity; the undelivered part is
-- refunded to the wallet and only the delivered value counts as sales.
ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'partial';
