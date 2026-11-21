-- Make your own account the admin. Run in the Supabase SQL editor.
-- 1) Sign up on the website with your admin email and confirm it.
-- 2) Put that email below and run this once.
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin' FROM auth.users WHERE lower(email) = lower('PUT-YOUR-ADMIN-EMAIL-HERE')
ON CONFLICT DO NOTHING;

-- Check it worked (should return one row with role = admin):
SELECT u.email, r.role FROM auth.users u JOIN public.user_roles r ON r.user_id = u.id
WHERE r.role = 'admin';
