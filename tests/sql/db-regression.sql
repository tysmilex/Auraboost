-- DATABASE REGRESSION TEST: run in the Supabase SQL editor (or any agent's execute_sql tool).
-- It builds throw-away users/products, checks the rules both agents depend on, then ENDS WITH AN ERROR ON PURPOSE.
-- That error rolls everything back, and its message is the report. Expect every line to say "(good)" or match "want ...".
-- Run it after ANY database change and before handing over. It does not leave data behind.
DO $$
DECLARE
  cust uuid := gen_random_uuid();
  pk uuid; pn uuid; pc uuid; pz uuid;
  o public.orders; o2 public.orders;
  log text := ''; n int; bal numeric; r numeric;
BEGIN
  INSERT INTO auth.users (id, email) VALUES (cust,'c-'||cust||'@example.invalid');
  PERFORM public.credit_wallet_paystack(cust, 500000, 'review_ref_1');
  INSERT INTO public.provider_services (provider, service_id, name, cost_per_1k, min_order, max_order, service_type) VALUES
    ('thekclaut','R1','plain',1000,10,100000,'Default'),
    ('thekclaut','R2','needs text',1000,10,100000,'Custom Comments'),
    ('thekclaut','R3','cheap',0.0001,1,100000,'Default'),
    ('n1panel','R4','usd',2.00,10,100000,'Default');
  INSERT INTO public.products (platform, display_name, provider_service_id, provider) VALUES ('X','plain','R1','thekclaut') RETURNING id INTO pk;
  INSERT INTO public.products (platform, display_name, provider_service_id, provider) VALUES ('X','comments','R2','thekclaut') RETURNING id INTO pc;
  INSERT INTO public.products (platform, display_name, provider_service_id, provider) VALUES ('X','cheap','R3','thekclaut') RETURNING id INTO pz;
  INSERT INTO public.products (platform, display_name, provider_service_id, provider) VALUES ('X','usd','R4','n1panel') RETURNING id INTO pn;

  log := log || E'--- A. Order rules (Agent B, migration 09) ---\n';
  o := public.place_product_order(cust, pk, '   https://x.example/ok   ', 100);
  log := log || 'A1 normal order: price ' || o.price || ', link trimmed = ' || (o.link = 'https://x.example/ok') || ', needs_review = ' || o.needs_review || ', submit_attempted_at = ' || coalesce(o.submit_attempted_at::text,'null') || E' (want 120.00 / true / false / null; assumes the standard TheKclaut rules)\n';
  BEGIN PERFORM public.place_product_order(cust, pk, 'https://x.example/' || repeat('a', 490), 100); log := log || E'A2 501-char link: ALLOWED (BAD)\n';
  EXCEPTION WHEN OTHERS THEN log := log || 'A2 501-char link refused: ' || SQLERRM || E' (good)\n'; END;
  BEGIN PERFORM public.place_product_order(cust, pc, 'https://x.example/c', 100); log := log || E'A3 "Custom Comments" service: ALLOWED (BAD)\n';
  EXCEPTION WHEN OTHERS THEN log := log || 'A3 "Custom Comments" service refused: ' || SQLERRM || E' (good)\n'; END;
  BEGIN PERFORM public.place_product_order(cust, pz, 'https://x.example/z', 1); log := log || E'A4 order that rounds to N0.00: ALLOWED (BAD)\n';
  EXCEPTION WHEN OTHERS THEN log := log || 'A4 order that would cost N0.00 refused: ' || SQLERRM || E' (good)\n'; END;
  SELECT balance INTO bal FROM public.wallets WHERE user_id = cust;
  log := log || 'A5 wallet after the refused orders = ' || bal || E' (want 499880.00: only the first order charged)\n';

  log := log || E'--- B. Pricing and refunds (Agent A) ---\n';
  o2 := public.place_product_order(cust, pn, 'https://x.example/n', 1000);
  log := log || 'B1 N1Panel $2.00/1k x1000 at the stored dollar rate: charged ' || o2.price || ', real cost ' || o2.provider_cost_ngn || E' (want 3361.18 / 2688.94 only while the rate is 1344.4702; otherwise check price = 2 x rate x 1.25)\n';
  log := log || 'B2 TheKclaut tiers: 4999 -> ' || public.customer_price_per_1k('thekclaut',4999) || ', 5000 -> ' || public.customer_price_per_1k('thekclaut',5000) || E' (want 5998.8000 / 5650.0000)\n';
  r := public.refund_order_to_total(o.id, o.price, 'review', 'refunded');
  log := log || 'B3 refund paid ' || r;
  r := public.refund_order_to_total(o.id, o.price, 'review', 'refunded');
  log := log || ', repeated refund paid ' || r || E' (want 120 / 0)\n';

  log := log || E'--- C. What a logged-in customer can see in the browser ---\n';
  PERFORM set_config('request.jwt.claim.sub', cust::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub',cust::text,'role','authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN PERFORM 1 FROM public.orders; log := log || E'C1 customer reading orders in the browser: ALLOWED (orders are meant to be server-only now)\n';
  EXCEPTION WHEN insufficient_privilege THEN log := log || E'C1 customer reading orders in the browser: refused (good)\n'; END;
  BEGIN PERFORM 1 FROM public.products; log := log || E'C2 customer reading products: ALLOWED (BAD)\n';
  EXCEPTION WHEN insufficient_privilege THEN log := log || E'C2 customer reading products: refused (good)\n'; END;
  SELECT count(*) INTO n FROM (SELECT status, display_name FROM public.customer_profiles) q;
  log := log || 'C3 customer reading own profile status/name: rows ' || n || E' (want 1)\n';
  BEGIN EXECUTE 'SELECT notes FROM public.customer_profiles'; log := log || E'C4 customer reading admin notes: ALLOWED (BAD)\n';
  EXCEPTION WHEN insufficient_privilege THEN log := log || E'C4 customer reading admin notes: refused (good)\n'; END;
  BEGIN PERFORM public.run_site_hook('/api/public/hooks/sync-orders'); log := log || E'C5 customer running the timer helper: ALLOWED (BAD)\n';
  EXCEPTION WHEN insufficient_privilege THEN log := log || E'C5 customer running the timer helper: refused (good)\n'; END;
  RESET ROLE;

  log := log || E'--- D. Timer helper safety ---\n';
  BEGIN PERFORM public.run_site_hook('/etc/passwd'); log := log || E'D1 bad path accepted (BAD)\n';
  EXCEPTION WHEN OTHERS THEN log := log || 'D1 bad path refused: ' || left(SQLERRM,70) || E' (good)\n'; END;
  BEGIN PERFORM public.run_site_hook('/api/public/hooks/../../admin'); log := log || E'D2 path-trick accepted (BAD)\n';
  EXCEPTION WHEN OTHERS THEN log := log || 'D2 path-trick refused: ' || left(SQLERRM,70) || E' (good)\n'; END;

  RAISE EXCEPTION E'\n=== DATABASE REGRESSION REPORT (everything rolled back) ===\n%', log;
END $$;
