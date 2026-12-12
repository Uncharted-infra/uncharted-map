begin;

create function pg_temp.assert(ok boolean, reason text) returns void
language plpgsql as $$
begin
  if ok is distinct from true then raise exception '%', reason; end if;
end;
$$;

select pg_temp.assert(
  (select count(*) = 2 and not bool_or(published) from public.shops
   where slug in ('pilot-staging-ice-cream', 'pilot-staging-cookies')),
  'migration creates two unpublished staging shops'
);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000a', 'a@example.invalid', '{}'),
  ('00000000-0000-4000-8000-00000000000b', 'b@example.invalid', '{}'),
  ('00000000-0000-4000-8000-00000000000c', 'c@example.invalid', '{}');

select pg_temp.assert(
  (select count(*) = 3 from public.profiles
   where id in (
     '00000000-0000-4000-8000-00000000000a',
     '00000000-0000-4000-8000-00000000000b',
     '00000000-0000-4000-8000-00000000000c'
   ))
  and not exists (select from public.shop_members),
  'signing up creates profiles without granting membership to any shop'
);

insert into public.shop_members (profile_id, shop_id)
select '00000000-0000-4000-8000-00000000000a'::uuid, id from public.shops where slug = 'pilot-staging-ice-cream'
union all
select '00000000-0000-4000-8000-00000000000b', id from public.shops where slug = 'pilot-staging-cookies';

select set_config('pilot_test.shop_a_id', id::text, true) from public.shops where slug = 'pilot-staging-ice-cream';
select set_config('pilot_test.shop_b_id', id::text, true) from public.shops where slug = 'pilot-staging-cookies';

do $$
begin
  begin
    insert into public.shop_members (profile_id, shop_id)
    values ('00000000-0000-4000-8000-00000000000a', current_setting('pilot_test.shop_b_id')::uuid);
    raise exception 'Profile was assigned to two pilot shops';
  exception when unique_violation then null;
  end;

  begin
    update public.shops set pickup_timezone = 'EDT' where slug = 'pilot-staging-ice-cream';
    raise exception 'Non-IANA timezone abbreviation was accepted';
  exception when check_violation then null;
  end;
end;
$$;

update public.shops set
  pickup_location = 'Pickup counter', pickup_timezone = 'America/New_York',
  order_cutoff_at = now() + interval '1 day',
  pickup_starts_at = now() + interval '2 days',
  pickup_ends_at = now() + interval '3 days',
  published = (slug = 'pilot-staging-ice-cream')
where slug in ('pilot-staging-ice-cream', 'pilot-staging-cookies');

insert into public.menu_items (id, shop_id, name, price_cents, available)
select '10000000-0000-4000-8000-00000000000a'::uuid, id, 'Pint', 800, true
from public.shops where slug = 'pilot-staging-ice-cream'
union all
select '10000000-0000-4000-8000-00000000000b', id, 'Box', 1200, true
from public.shops where slug = 'pilot-staging-cookies'
union all
select '10000000-0000-4000-8000-00000000000c', id, 'Sold out', 400, false
from public.shops where slug = 'pilot-staging-ice-cream';

insert into public.orders (id, shop_id, submission_key, customer_name, customer_phone, contact_consent,
  total_cents, pickup_location, pickup_timezone, pickup_starts_at, pickup_ends_at)
select replace(m.id::text, '10000000', '20000000')::uuid, s.id, m.id, 'Example Customer', '+12025550101',
  true, m.price_cents, s.pickup_location, s.pickup_timezone, s.pickup_starts_at, s.pickup_ends_at
from public.menu_items m join public.shops s on s.id = m.shop_id where m.available;

insert into public.order_items (shop_id, order_id, item_id, name, qty, unit_price_cents)
select shop_id, replace(id::text, '10000000', '20000000')::uuid, id, name, 1, price_cents
from public.menu_items where available;

do $$
begin
  begin
    insert into public.order_items (shop_id, order_id, item_id, name, qty, unit_price_cents)
    select shop_id, id, '10000000-0000-4000-8000-00000000000b', 'Wrong shop', 1, 1200
    from public.orders where id = '20000000-0000-4000-8000-00000000000a';
    raise exception 'Cross-shop line was inserted';
  exception when foreign_key_violation then null;
  end;
end;
$$;

set local role anon;
do $$
declare
  storefront jsonb := public.get_pilot_storefront('pilot-staging-ice-cream');
  table_name text;
begin
  perform pg_temp.assert(storefront->'items' = '[{"id":"10000000-0000-4000-8000-00000000000a","name":"Pint","description":"","priceCents":800}]',
    'guest sees only available products from the exact published shop');
  perform pg_temp.assert(
    (select array_agg(key order by key) from jsonb_object_keys(storefront) key)
      = array['acceptingOrders','currency','items','name','paymentMethod','pickupWindow','responseMinutes','slug'],
    'storefront returns only allowlisted fields'
  );
  perform pg_temp.assert((storefront->>'acceptingOrders')::boolean, 'published shop is open before cutoff');
  perform pg_temp.assert(public.get_pilot_storefront('pilot-staging-cookies') is null, 'unpublished shop is hidden');
  perform pg_temp.assert(public.get_pilot_storefront('%') is null, 'slug lookup does not support wildcards');

  foreach table_name in array array['shops', 'shop_members', 'menu_items', 'orders', 'order_items'] loop
    begin
      execute format('select * from public.%I', table_name);
      raise exception 'Guest read base table %', table_name;
    exception when insufficient_privilege then null;
    end;
    begin
      execute format('insert into public.%I default values', table_name);
      raise exception 'Guest inserted into %', table_name;
    exception when insufficient_privilege then null;
    end;
  end loop;
end;
$$;
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-00000000000a';
set local request.jwt.claims = '{"session_id":"session-a"}';
select pg_temp.assert(public.owner_mfa_access() = 'MFA_REQUIRED'
  and not exists (select from public.shop_members)
  and not exists (select from public.shops)
  and not exists (select from public.menu_items)
  and not exists (select from public.orders)
  and not exists (select from public.order_items),
  'a signed-in owner has no direct pilot data access before email MFA');
select pg_temp.assert(not has_table_privilege('public.owner_mfa_sessions', 'insert')
  and not has_table_privilege('public.owner_email_challenges', 'select')
  and not has_table_privilege('public.owner_email_send_limits', 'update')
  and not has_function_privilege('public.owner_mfa_verify(uuid,text,text)', 'execute'),
  'the authenticated role cannot read secrets or verify itself directly');
reset role;

do $$
declare
  owner_id constant uuid := '00000000-0000-4000-8000-00000000000a';
  result jsonb;
begin
  set local role service_role;
  perform pg_temp.assert(public.owner_mfa_reserve(owner_id, 'session-a', 'A@example.invalid', 'first') ->> 'code' = 'SENT',
    'a service-role sender can reserve the first code');
  perform pg_temp.assert(public.owner_mfa_reserve(owner_id, 'different-session', 'a@example.invalid', 'other') ->> 'code' = 'RATE_LIMITED',
    'cooldown is shared across sessions and email case');
  perform pg_temp.assert(public.owner_mfa_verify(owner_id, 'different-session', 'first') ->> 'code' = 'NO_ACTIVE_CODE',
    'a code cannot verify another session of the same user');

  for tries_left in reverse 4..1 loop
    result := public.owner_mfa_verify(owner_id, 'session-a', 'incorrect');
    perform pg_temp.assert(result ->> 'code' = 'CODE_INVALID' and (result ->> 'attemptsLeft')::integer = tries_left,
      'wrong submits decrement the challenge attempts');
  end loop;
  perform pg_temp.assert(public.owner_mfa_verify(owner_id, 'session-a', 'incorrect') ->> 'code' = 'TOO_MANY_ATTEMPTS'
    and public.owner_mfa_verify(owner_id, 'session-a', 'first') ->> 'code' = 'TOO_MANY_ATTEMPTS',
    'the fifth wrong try permanently locks the current challenge');

  update public.owner_email_send_limits set last_sent_at = now() - interval '60 seconds' where email = 'a@example.invalid';
  perform pg_temp.assert(public.owner_mfa_reserve(owner_id, 'session-a', 'a@example.invalid', 'expired') ->> 'code' = 'SENT',
    'the cooldown allows a replacement code after 60 seconds');
  update public.owner_email_challenges set expires_at = now() where session_id = 'session-a';
  perform pg_temp.assert(public.owner_mfa_verify(owner_id, 'session-a', 'expired') ->> 'code' = 'CODE_EXPIRED',
    'an expired code cannot verify the session');

  for sends in 3..10 loop
    update public.owner_email_send_limits set last_sent_at = now() - interval '60 seconds' where email = 'a@example.invalid';
    perform pg_temp.assert(public.owner_mfa_reserve(owner_id, 'session-a', 'a@example.invalid', 'replacement') ->> 'code' = 'SENT',
      'sends up to the daily cap succeed');
  end loop;
  perform pg_temp.assert(public.owner_mfa_reserve(owner_id, 'different-session', 'A@example.invalid', 'ignored') ->> 'code' = 'DAILY_LIMIT',
    'the eleventh send is rejected across sessions and email case');
  result := public.owner_mfa_send_state('a@example.invalid', clock_timestamp());
  perform pg_temp.assert((result ->> 'sendsLeftToday')::integer = 0 and (result ->> 'dailyResetInSeconds')::integer > 0,
    'status reports an exhausted daily budget');
  perform pg_temp.assert(public.owner_mfa_verify(owner_id, 'session-a', 'xeplacement') ->> 'code' = 'CODE_INVALID',
    'a same-length hash with a different first byte is rejected');
  perform pg_temp.assert(public.owner_mfa_verify(owner_id, 'session-a', 'replacemenx') ->> 'code' = 'CODE_INVALID',
    'a same-length hash with a different last byte is rejected');
  perform pg_temp.assert(public.owner_mfa_verify(owner_id, 'session-a', null) ->> 'code' = 'CODE_INVALID',
    'a null hash is rejected');
  perform pg_temp.assert(public.owner_mfa_verify(owner_id, 'session-a', 'expired') ->> 'code' = 'CODE_INVALID'
    and public.owner_mfa_verify(owner_id, 'session-a', 'replacement') ->> 'code' = 'VERIFIED',
    'resend invalidates the old code and resets attempts');
  perform pg_temp.assert(public.owner_mfa_verify(owner_id, 'session-a', 'replacement') ->> 'code' = 'NO_ACTIVE_CODE',
    'successful verification consumes the code');
  reset role;
end;
$$;

insert into public.owner_mfa_sessions (session_id, user_id)
  values ('session-b', '00000000-0000-4000-8000-00000000000b');

set local role authenticated;
set local request.jwt.claims = '{"session_id":"different-session"}';
select pg_temp.assert(public.owner_mfa_access() = 'MFA_REQUIRED'
  and not exists (select from public.shops), 'a new session of a verified owner is still gated');
set local request.jwt.claims = '{"session_id":"session-a"}';
select pg_temp.assert(public.owner_mfa_access() = 'VERIFIED', 'the verified session unlocks its owner');
select pg_temp.assert((select array_agg(slug) = array['pilot-staging-ice-cream'] from public.shops),
  'owner A selects only the assigned shop');
select pg_temp.assert((select count(*) = 2 and bool_and(name <> 'Box') from public.menu_items),
  'owner A sees own menu, including sold-out items, and not owner B menu');
select pg_temp.assert((select count(*) = 1 and bool_and(id = '20000000-0000-4000-8000-00000000000a')
  from public.orders), 'owner A sees only own orders');
select pg_temp.assert((select array_agg(name) = array['Pint'] from public.order_items),
  'owner A sees only own order lines');

do $$
declare
  changed_count integer;
begin
  update public.shops set paused = true where slug = 'pilot-staging-cookies';
  get diagnostics changed_count = row_count;
  perform pg_temp.assert(changed_count = 0, 'owner A cannot update shop B');
  update public.menu_items set price_cents = 1 where id = '10000000-0000-4000-8000-00000000000b';
  get diagnostics changed_count = row_count;
  perform pg_temp.assert(changed_count = 0, 'owner A cannot change shop B menu');
  update public.orders set status = 'accepted' where id = '20000000-0000-4000-8000-00000000000b';
  get diagnostics changed_count = row_count;
  perform pg_temp.assert(changed_count = 0, 'owner A cannot change shop B orders');

  begin
    insert into public.menu_items (shop_id, name, price_cents)
    values (current_setting('pilot_test.shop_b_id')::uuid, 'Cross-shop insert', 20);
    raise exception 'Owner A inserted a shop B menu item';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.shop_members (shop_id, profile_id)
    values (current_setting('pilot_test.shop_b_id')::uuid, '00000000-0000-4000-8000-00000000000a');
    raise exception 'Owner changed their membership';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.orders default values;
    raise exception 'Owner bypassed checkout';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.orders set total_cents = 1;
    raise exception 'Owner changed historical order total';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.order_items set unit_price_cents = 1;
    raise exception 'Owner changed historical line price';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.orders set status = 'ready' where id = '20000000-0000-4000-8000-00000000000a';
    raise exception 'Owner skipped a status';
  exception when check_violation then null;
  end;
end;
$$;

update public.shops set paused = true where slug = 'pilot-staging-ice-cream';
update public.menu_items set price_cents = 999 where id = '10000000-0000-4000-8000-00000000000a';
insert into public.menu_items (shop_id, name, price_cents)
select id, 'New item', 500 from public.shops where slug = 'pilot-staging-ice-cream';
update public.orders set status = 'accepted' where status = 'placed';
update public.orders set status = 'ready' where status = 'accepted';
update public.orders set status = 'completed' where status = 'ready';
select pg_temp.assert(
  (select status = 'completed' and total_cents = 800 and accepted_at is not null and ready_at is not null
    and completed_at is not null from public.orders),
  'owner advances own order, with persisted timestamps and immutable totals'
);
select pg_temp.assert((select unit_price_cents = 800 from public.order_items), 'menu edits do not change line snapshots');

set local request.jwt.claim.sub = '00000000-0000-4000-8000-00000000000b';
select pg_temp.assert(not public.owner_mfa_verified(), 'another user cannot use a verified owner session ID');
set local request.jwt.claims = '{"session_id":"session-b"}';
select pg_temp.assert((select array_agg(slug) = array['pilot-staging-cookies'] from public.shops),
  'owner B selects only the assigned shop');
select pg_temp.assert((select array_agg(name) = array['Box'] from public.menu_items), 'owner B sees only own menu');
select pg_temp.assert((select count(*) = 1 and bool_and(id = '20000000-0000-4000-8000-00000000000b')
  from public.orders), 'owner B sees only own orders');
select pg_temp.assert((select array_agg(name) = array['Box'] from public.order_items), 'owner B sees only own lines');
update public.orders set status = 'cancelled' where status = 'placed';
select pg_temp.assert((select status = 'cancelled' and cancelled_at is not null from public.orders),
  'owner B cancels own placed order');

set local request.jwt.claim.sub = '00000000-0000-4000-8000-00000000000c';
select pg_temp.assert(public.owner_mfa_access() = 'SHOP_NOT_PROVISIONED', 'MFA endpoints can reject a user without membership');
select pg_temp.assert(
  not exists (select from public.shops)
  and not exists (select from public.shop_members)
  and not exists (select from public.menu_items)
  and not exists (select from public.orders)
  and not exists (select from public.order_items),
  'unprovisioned user has no shop, membership, menu, or orders'
);

do $$
declare
  changed_count integer;
begin
  update public.shops set paused = true where id = current_setting('pilot_test.shop_a_id')::uuid;
  get diagnostics changed_count = row_count;
  perform pg_temp.assert(changed_count = 0, 'unprovisioned user cannot mutate any shop');

  update public.menu_items set price_cents = 1 where id = '10000000-0000-4000-8000-00000000000a';
  get diagnostics changed_count = row_count;
  perform pg_temp.assert(changed_count = 0, 'unprovisioned user cannot mutate any menu item');

  update public.orders set status = 'accepted' where id = '20000000-0000-4000-8000-00000000000a';
  get diagnostics changed_count = row_count;
  perform pg_temp.assert(changed_count = 0, 'unprovisioned user cannot mutate any order');

  begin
    insert into public.shop_members (profile_id, shop_id)
    values ('00000000-0000-4000-8000-00000000000c', current_setting('pilot_test.shop_a_id')::uuid);
    raise exception 'Unprovisioned user claimed a shop';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.menu_items (shop_id, name, price_cents)
    values (current_setting('pilot_test.shop_a_id')::uuid, 'Forged item', 100);
    raise exception 'Unprovisioned user inserted into shop A menu';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;

set local role anon;
select pg_temp.assert(not (public.get_pilot_storefront('pilot-staging-ice-cream')->>'acceptingOrders')::boolean,
  'pausing closes the public link');
reset role;

set local role service_role;
select pg_temp.assert(not has_table_privilege('public.orders', 'INSERT')
  and not has_table_privilege('public.order_items', 'INSERT'), 'service role has no direct checkout inserts');
reset role;

rollback;
\echo 'PASS: pilot migration, tenant isolation, storefront and immutable order snapshots'
