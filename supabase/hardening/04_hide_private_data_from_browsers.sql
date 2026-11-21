-- Already applied to the new Supabase project "boostcamp".
-- The website's browser code uses the PUBLIC key. Row rules decide which ROWS a person may read, but not which
-- COLUMNS. These column permissions stop customers (and logged-out visitors) reading private data.
-- The website's server uses the service key and is not affected.

-- 1) products holds the supplier name and each supplier's service ID. The browser never reads it directly
--    (everything goes through the server), so close it completely, even for logged-out visitors.
REVOKE ALL ON public.products FROM anon, authenticated;

-- 2) orders: hide the real supplier cost, supplier name, raw supplier replies and admin notes
REVOKE SELECT ON public.orders FROM authenticated;
GRANT SELECT (id, user_id, service_id, product_id, link, quantity, price, status, notes,
              provider_order_id, provider_status, start_count, remains, last_synced_at,
              error_message, created_at, updated_at, refunded_amount)
  ON public.orders TO authenticated;

-- 3) customer_profiles: hide the admin's private notes about a customer
REVOKE SELECT ON public.customer_profiles FROM authenticated;
GRANT SELECT (user_id, status, display_name, avatar_url, created_at, updated_at)
  ON public.customer_profiles TO authenticated;

-- 4) services (older table, still joined to orders): only the safe columns, same as for visitors
REVOKE SELECT ON public.services FROM authenticated;
GRANT SELECT (id, platform, name, description, price_per_unit, min_quantity, max_quantity,
              is_active, price_is_manual, category, created_at)
  ON public.services TO authenticated;

-- ...and a customer may see the service name on THEIR OWN orders (those rows are inactive, so they were
-- hidden and the order list could not show what each order was for)
CREATE POLICY "customers read services on their own orders" ON public.services
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.service_id = services.id AND o.user_id = auth.uid()));

-- 5) Live order updates: send only the safe columns (plain identity = the row id)
ALTER TABLE public.orders REPLICA IDENTITY DEFAULT;
ALTER PUBLICATION supabase_realtime DROP TABLE public.orders;
ALTER PUBLICATION supabase_realtime ADD TABLE public.orders
  (id, user_id, service_id, product_id, link, quantity, price, status, notes,
   provider_order_id, provider_status, start_count, remains, last_synced_at,
   error_message, created_at, updated_at, refunded_amount);
