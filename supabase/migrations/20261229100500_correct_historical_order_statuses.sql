-- AuraBoost — correct historical order status labels without deleting history.
--
-- No order, transaction, payment or refund row is removed. This only corrects
-- labels on old completed rows that were fully or partly refunded, so the
-- admin lists and financial reports agree with the saved refund amounts.
--
-- Fully refunded completed orders become 'refunded'; partly refunded completed
-- orders become 'partial'. Cancelled and failed orders keep their original
-- status. The shared reporting rules already count all of these at their
-- recognised value (₦0 for fully refunded/cancelled/failed).
UPDATE public.orders
SET status = 'refunded', updated_at = now()
WHERE status = 'completed'
  AND price > 0
  AND refunded_amount >= price;

UPDATE public.orders
SET status = 'partial', updated_at = now()
WHERE status = 'completed'
  AND price > 0
  AND refunded_amount > 0
  AND refunded_amount < price;
