-- AuraBoost — reconcile the pre-existing support tickets table.
--
-- Some environments already had an older public.support_tickets table from the
-- Telegram support work (with ticket_no, a uuid order_id foreign key and
-- different check constraints). The previous migration used
-- "create table if not exists", so it kept those old columns and the new
-- Tickets page failed with "column support_tickets.reference does not exist".
--
-- This migration makes both an existing table and a freshly created table
-- match the schema the Tickets page expects. It is safe to run on a fresh
-- database.

alter table public.support_tickets add column if not exists reference text;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'support_tickets' and column_name = 'ticket_no'
  ) then
    execute $sql$
      update public.support_tickets
      set reference = 'TKT-' || ticket_no::text
      where reference is null
    $sql$;
  end if;
end $$;

update public.support_tickets
set reference = 'TKT-' || replace(id::text, '-', '')
where reference is null;

alter table public.support_tickets alter column reference set not null;

do $$
begin
  if not exists (
    select 1
    from pg_index i
    join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey)
    where i.indrelid = 'public.support_tickets'::regclass
      and i.indisunique
      and a.attname = 'reference'
  ) then
    alter table public.support_tickets
      add constraint support_tickets_reference_key unique (reference);
  end if;
end $$;

-- The old table tied order_id to orders(id) as uuid. Tickets accept any order
-- reference typed by the customer, so keep the column as text.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'support_tickets'
      and column_name = 'order_id' and data_type = 'uuid'
  ) then
    alter table public.support_tickets drop constraint if exists support_tickets_order_id_fkey;
    alter table public.support_tickets alter column order_id type text using order_id::text;
  end if;
end $$;

alter table public.support_tickets drop constraint if exists support_tickets_subject_check;
alter table public.support_tickets
  add constraint support_tickets_subject_check check (char_length(subject) between 3 and 160);

alter table public.support_tickets drop constraint if exists support_tickets_category_check;
alter table public.support_tickets
  add constraint support_tickets_category_check
  check (category in ('order', 'payment', 'account', 'service', 'refund', 'other'));

-- Older tables use an identity sequence for ticket_no; the server role needs
-- access to it so inserts through server functions keep working.
do $$
begin
  if to_regclass('public.support_tickets_ticket_no_seq') is not null then
    grant usage, select on sequence public.support_tickets_ticket_no_seq to service_role;
  end if;
end $$;

revoke all on table public.support_tickets from anon, authenticated;
revoke all on table public.support_ticket_messages from anon, authenticated;
grant all on table public.support_tickets to service_role;
grant all on table public.support_ticket_messages to service_role;
