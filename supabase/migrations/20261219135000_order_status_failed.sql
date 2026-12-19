-- AuraBoost — allow a failed order state distinct from cancelled/refunded.
-- Additive enum change only; existing rows are not changed.
alter type public.order_status add value if not exists 'failed';
