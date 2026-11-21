-- BACKGROUND TIMERS: how they work (they ALREADY EXIST: created by Agent B in migration 09).
-- Run this file ONLY to re-create them if they are missing. Check first:  SELECT jobname, schedule, active FROM cron.job;
--
-- Design (good, keep it): the site address and the timer password live in Supabase VAULT, never in the job text.
--   Vault secret "site_url"    = the website address, e.g. https://YOUR-SITE.onrender.com   (no trailing slash)
--   Vault secret "cron_secret" = a long random password. It MUST equal CRON_SECRET in Render's environment.
--   View/edit them in the Supabase dashboard: Integrations > Vault. Create them (if missing) with:
--     SELECT vault.create_secret('https://YOUR-SITE.onrender.com', 'site_url',    'Public address of the website');
--     SELECT vault.create_secret('PUT-A-LONG-RANDOM-PASSWORD',     'cron_secret', 'Must equal CRON_SECRET in Render');
--   The helper public.run_site_hook(path) reads both, only accepts addresses like /api/public/hooks/<name>, and sends
--   the password in the x-cron-secret header. Only the database (not customers or visitors) can run it.
--
-- The 5 jobs (times are UTC; Nigeria is UTC+1):
SELECT cron.schedule('boostcamp-sync-orders',            '*/5 * * * *', $$SELECT public.run_site_hook('/api/public/hooks/sync-orders')$$);
SELECT cron.schedule('boostcamp-sync-provider-balances', '*/30 * * * *', $$SELECT public.run_site_hook('/api/public/hooks/sync-provider-balances')$$);
SELECT cron.schedule('boostcamp-sync-provider-catalog',  '0 3 * * *',   $$SELECT public.run_site_hook('/api/public/hooks/sync-provider-catalog')$$);
SELECT cron.schedule('boostcamp-sync-services',          '30 3 * * *',  $$SELECT public.run_site_hook('/api/public/hooks/sync-services')$$);
SELECT cron.schedule('boostcamp-sync-fx-rate',           '0 5 * * *',   $$SELECT public.run_site_hook('/api/public/hooks/sync-fx-rate')$$);

-- HOW TO CHECK THEY REALLY WORK (a job "succeeded" only means the database SENT the request):
--   SELECT jobid, status, start_time, return_message FROM cron.job_run_details ORDER BY start_time DESC LIMIT 20;
--   SELECT created, status_code, left(content,120) AS site_reply, error_msg FROM net._http_response ORDER BY created DESC LIMIT 20;
--   Healthy = status_code 200. 401 = the passwords do not match. 500 = the site is missing a key (e.g. SUPABASE_SERVICE_ROLE_KEY).
-- Pause one:   SELECT cron.alter_job((SELECT jobid FROM cron.job WHERE jobname='boostcamp-sync-orders'), active := false);
-- Resume it:   SELECT cron.alter_job((SELECT jobid FROM cron.job WHERE jobname='boostcamp-sync-orders'), active := true);
-- Test jobs: if you create any for testing, remove them in the same session with cron.unschedule('name').
