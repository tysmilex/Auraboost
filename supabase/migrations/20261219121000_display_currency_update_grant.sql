-- The currency picker writes the signed-in customer's chosen display currency
-- to their own profile. The column was readable after the previous migration
-- but still not writable, so the choice never followed the customer to a
-- second device. Grant only that one column; status and admin notes stay closed.
grant update (display_currency) on public.customer_profiles to authenticated;
