-- AuraBoost — extra fields for reviewing N1 Panel services
--
-- customer_name    : the name AuraBoost shows to customers (blank = use the provider name)
-- review_note      : private note an administrator writes while reviewing
--
-- Both are additive and are never written by a provider sync.

alter table public.provider_services add column if not exists customer_name text;
alter table public.provider_services add column if not exists review_note text;

comment on column public.provider_services.customer_name is 'AuraBoost name shown to customers. Never overwritten by a provider sync.';
comment on column public.provider_services.review_note is 'Private admin note from the review screen.';
