-- STATE CHECK: run this FIRST in every session, before changing the database or Render. Read-only.
-- Compare with docs/TASKS.md and docs/HANDOFF.md. Anything that changed and is not explained there: STOP and tell the owner.
-- Also check (outside SQL): list the Supabase migrations, and the Render service's latest deploys.

-- 1) Tables, functions, columns, policies, data counts, supplier settings, triggers
SELECT '1 table' AS kind, c.relname AS name,
  'RLS=' || c.relrowsecurity || ' | policies=' || (SELECT count(*) FROM pg_policies p WHERE p.schemaname='public' AND p.tablename=c.relname)
  || ' | anon=' || coalesce((SELECT string_agg(DISTINCT privilege_type, ',') FROM information_schema.role_table_grants g WHERE g.table_schema='public' AND g.table_name=c.relname AND g.grantee='anon'),'-')
  || ' | logged-in=' || coalesce((SELECT string_agg(DISTINCT privilege_type, ',') FROM information_schema.role_table_grants g WHERE g.table_schema='public' AND g.table_name=c.relname AND g.grantee='authenticated'),'-') AS detail
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r'
UNION ALL
SELECT '2 function', p.proname,
  CASE WHEN p.prosecdef THEN 'security definer' ELSE 'invoker' END || ' | anon=' || has_function_privilege('anon',p.oid,'EXECUTE') || ' logged-in=' || has_function_privilege('authenticated',p.oid,'EXECUTE') || ' server=' || has_function_privilege('service_role',p.oid,'EXECUTE')
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'
UNION ALL
SELECT '3 columns', table_name, string_agg(column_name, ', ' ORDER BY ordinal_position) FROM information_schema.columns WHERE table_schema='public' AND table_name IN ('orders','customer_profiles','providers') GROUP BY table_name
UNION ALL
SELECT '4 policy', tablename || ' / ' || policyname, cmd FROM pg_policies WHERE schemaname='public' AND tablename IN ('orders','services','products','customer_profiles')
UNION ALL
SELECT '5 data', 'row counts', 'users=' || (SELECT count(*) FROM auth.users) || ' admins=' || (SELECT count(*) FROM public.user_roles WHERE role='admin') || ' products=' || (SELECT count(*) FROM public.products) || ' provider_services=' || (SELECT count(*) FROM public.provider_services) || ' orders=' || (SELECT count(*) FROM public.orders) || ' transactions=' || (SELECT count(*) FROM public.transactions) || ' wallets_total=' || (SELECT coalesce(sum(balance),0) FROM public.wallets)
UNION ALL
SELECT '6 providers', code, 'currency=' || currency || ' fx=' || fx_rate_to_ngn || ' auto=' || fx_auto || ' markup=' || markup_percent || ' high=' || coalesce(markup_percent_high::text,'-') || ' thr=' || coalesce(markup_threshold_ngn::text,'-') FROM public.providers
UNION ALL
SELECT '7 trigger', event_object_table || ' / ' || trigger_name, action_timing || ' ' || event_manipulation FROM information_schema.triggers WHERE trigger_schema IN ('public','auth')
UNION ALL
SELECT '8 timer', j.jobname, j.schedule || ' | active=' || j.active || ' | ' || regexp_replace(j.command, '\s+', ' ', 'g') FROM cron.job j
UNION ALL
SELECT '9 vault secret (name only)', s.name, 'created ' || s.created_at::date FROM vault.secrets s
UNION ALL
SELECT '10 database clock', 'now()', now()::text
ORDER BY 1, 2;
