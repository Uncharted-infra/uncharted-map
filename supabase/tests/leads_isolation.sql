begin;

insert into public.shops (id, slug, name)
values ('3a0b1add-67b5-49d8-8b36-469aecc3110b', 'lead-test', 'Lead Test Shop');

set local role service_role;
insert into public.leads (name, email, shop_name, segment, consent_at)
values ('Test Owner', 'owner@example.com', 'Lead Test Shop', 'bakery', now());

do $$
begin
  if (select count(*) from public.leads where email = 'owner@example.com' and status = 'new' and source = 'inbound') <> 1 then
    raise exception 'service_role could not see the new inbound lead';
  end if;

  begin
    update public.leads set status = 'approved' where email = 'owner@example.com';
    raise exception 'approved lead did not require a shop';
  exception when check_violation then
    null;
  end;

  update public.leads set status = 'approved', shop_id = '3a0b1add-67b5-49d8-8b36-469aecc3110b'
  where email = 'owner@example.com';

  for attempt in 1..10 loop
    if not public.consume_lead_rate_limit('192.0.2.1') then
      raise exception 'rate limit denied attempt %', attempt;
    end if;
  end loop;
  if public.consume_lead_rate_limit('192.0.2.1') then
    raise exception 'rate limit allowed an eleventh attempt';
  end if;
  if not public.consume_lead_rate_limit('192.0.2.2') then
    raise exception 'rate limit affected a second IP';
  end if;

  update public.lead_rate_limits set window_start = window_start - interval '30 minutes';
  if not public.consume_lead_rate_limit('192.0.2.1') then
    raise exception 'rate limit did not reset after its window';
  end if;
end;
$$;
reset role;

do $$
declare
  role_name text;
begin
  foreach role_name in array array['anon', 'authenticated'] loop
    execute format('set local role %I', role_name);
    begin
      perform 1 from public.leads;
      raise exception '% could read leads', role_name;
    exception when insufficient_privilege then
      null;
    end;
    begin
      perform public.consume_lead_rate_limit('192.0.2.1');
      raise exception '% could consume the rate limit', role_name;
    exception when insufficient_privilege then
      null;
    end;
    reset role;
  end loop;
end;
$$;

rollback;
