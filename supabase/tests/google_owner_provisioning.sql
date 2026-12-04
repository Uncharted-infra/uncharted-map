begin;

create function pg_temp.assert(ok boolean, reason text) returns void
language plpgsql as $$
begin
  if ok is distinct from true then raise exception '%', reason; end if;
end;
$$;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-000000000071', 'OwNeR@example.invalid', '{}'),
  ('00000000-0000-4000-8000-000000000072', 'new@example.invalid', '{}'),
  ('00000000-0000-4000-8000-000000000073', 'rejected@example.invalid', '{}');
update public.profiles set role = 'consumer' where id = '00000000-0000-4000-8000-000000000071';

insert into public.leads (id, name, email, shop_name, segment, status, shop_id)
select '00000000-0000-4000-8000-000000000077', 'Test owner', 'owner@example.invalid',
       'Test shop', 'ice_cream_shop', 'approved', id
from public.shops where slug = 'pilot-staging-ice-cream';
insert into public.leads (id, name, email, shop_name, segment, status) values
  ('00000000-0000-4000-8000-000000000078', 'New owner', 'new@example.invalid', 'New shop', 'other', 'new'),
  ('00000000-0000-4000-8000-000000000079', 'Rejected', 'rejected@example.invalid', 'Rejected shop', 'other', 'rejected');

select set_config('tid75.shop', id::text, true)
from public.shops where slug = 'pilot-staging-ice-cream';
select set_config('tid75.other_shop', id::text, true)
from public.shops where slug = 'pilot-staging-cookies';

select pg_temp.assert(
  not has_function_privilege('anon', 'public.provision_google_owner(uuid,text,uuid,uuid)', 'execute')
  and not has_function_privilege('authenticated', 'public.provision_google_owner(uuid,text,uuid,uuid)', 'execute'),
  'browser roles cannot call provisioning');

set local role service_role;
select pg_temp.assert(
  not public.provision_google_owner('00000000-0000-4000-8000-000000000071', 'OwNeR@example.invalid',
    '00000000-0000-4000-8000-000000000077', current_setting('tid75.shop')::uuid)
  and not public.provision_google_owner('00000000-0000-4000-8000-000000000072', 'owner@example.invalid',
    '00000000-0000-4000-8000-000000000077', current_setting('tid75.shop')::uuid)
  and not public.provision_google_owner('00000000-0000-4000-8000-000000000071', 'owner@example.invalid',
    '00000000-0000-4000-8000-000000000077', current_setting('tid75.other_shop')::uuid)
  and not public.provision_google_owner('00000000-0000-4000-8000-000000000072', 'new@example.invalid',
    '00000000-0000-4000-8000-000000000078', current_setting('tid75.shop')::uuid)
  and not public.provision_google_owner('00000000-0000-4000-8000-000000000073', 'rejected@example.invalid',
    '00000000-0000-4000-8000-000000000079', current_setting('tid75.shop')::uuid),
  'only the approved lead and matching lowercased auth email and shop can provision');
select pg_temp.assert(
  public.provision_google_owner('00000000-0000-4000-8000-000000000071', 'owner@example.invalid',
    '00000000-0000-4000-8000-000000000077', current_setting('tid75.shop')::uuid),
  'approved owner is provisioned');
select pg_temp.assert(
  public.provision_google_owner('00000000-0000-4000-8000-000000000071', 'owner@example.invalid',
    '00000000-0000-4000-8000-000000000077', current_setting('tid75.shop')::uuid),
  'repeat provisioning succeeds');
reset role;

select pg_temp.assert(
  (select count(*) = 1
   from public.shop_members m join public.profiles p on p.id = m.profile_id
   where p.id = '00000000-0000-4000-8000-000000000071' and p.role = 'owner' and p.email = 'owner@example.invalid'
     and m.shop_id = current_setting('tid75.shop')::uuid)
  and not exists (select 1 from public.shop_members where profile_id in (
    '00000000-0000-4000-8000-000000000072', '00000000-0000-4000-8000-000000000073')),
  'one approved owner has membership and no unapproved owner does');

rollback;
