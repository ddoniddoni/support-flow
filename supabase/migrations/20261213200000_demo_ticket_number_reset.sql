begin;
-- Keep demo ticket numbers stable across daily resets.
-- Without this, every reset draws 29 fresh numbers from ticket_number_seq and
-- SF numbers on the public demo grow without bound (SF-0046, SF-0075, ...).
--
-- The scenario builder is kept as is and wrapped: the wrapper rewinds the
-- sequence to the highest number held by a non-demo ticket, then rebuilds.
-- Demo tickets are deleted and recreated in the same transaction, so they get
-- the same numbers every day, and numbers of real customers' tickets are never reused.
alter function supportflow_private.reset_demo_workspace() rename to rebuild_demo_scenario;
revoke all on function supportflow_private.rebuild_demo_scenario() from public,anon,authenticated;

create function supportflow_private.reset_demo_workspace()
returns text language plpgsql security definer set search_path='' as $fn$
declare
  demo_customer uuid;
  floor_number bigint;
  number_seq regclass;
begin
  select id into demo_customer from public.profiles where lower(email)='customer@test.com';
  if demo_customer is null then
    -- Not a demo database: leave the sequence alone and let the builder report the skip.
    return supportflow_private.rebuild_demo_scenario();
  end if;

  -- One reset at a time, so two runs never interleave their sequence rewinds.
  perform pg_advisory_xact_lock(hashtextextended('supportflow.reset_demo_workspace', 0));

  select coalesce(max(t.ticket_number), 0) into floor_number
  from public.tickets t
  join public.profiles p on p.id = t.customer_id
  where p.id <> demo_customer
    and not (p.email like '%@persona.supportflow.test' and p.role = 'customer');

  -- Fresh schemas use an identity column; older databases use ticket_number_seq as the default.
  number_seq := coalesce(pg_get_serial_sequence('public.tickets', 'ticket_number'), 'public.ticket_number_seq')::regclass;
  if floor_number = 0 then
    perform setval(number_seq, 1, false);
  else
    perform setval(number_seq, floor_number, true);
  end if;

  return supportflow_private.rebuild_demo_scenario();
end;
$fn$;
revoke all on function supportflow_private.reset_demo_workspace() from public,anon,authenticated;
commit;
