create function public.provision_google_owner(p_user_id uuid, p_email text, p_lead_id uuid, p_shop_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current_shop_id uuid;
begin
  perform 1 from public.leads
    where id = p_lead_id and email = p_email and status = 'approved' and shop_id = p_shop_id
    for share;
  if not found then
    return false;
  end if;

  perform 1 from auth.users
    where id = p_user_id and lower(email) = p_email
    for no key update;
  if not found then
    return false;
  end if;

  select shop_id into v_current_shop_id from public.shop_members where profile_id = p_user_id;
  if found and v_current_shop_id <> p_shop_id then
    return false;
  end if;

  insert into public.profiles (id, email, role)
    values (p_user_id, p_email, 'owner')
    on conflict (id) do update set email = excluded.email, role = excluded.role
    where (profiles.email, profiles.role) is distinct from (excluded.email, excluded.role);

  insert into public.shop_members (profile_id, shop_id)
    values (p_user_id, p_shop_id)
    on conflict (profile_id) do nothing;

  return exists (
    select 1 from public.shop_members where profile_id = p_user_id and shop_id = p_shop_id
  );
end;
$$;

revoke all on function public.provision_google_owner(uuid, text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.provision_google_owner(uuid, text, uuid, uuid) to service_role;
