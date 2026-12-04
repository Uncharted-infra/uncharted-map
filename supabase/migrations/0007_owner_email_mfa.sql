create table public.owner_email_challenges (
  session_id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0 check (attempts between 0 and 5)
);

create table public.owner_mfa_sessions (
  session_id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  verified_at timestamptz not null default now()
);

create table public.owner_email_send_limits (
  email text primary key check (email = lower(email)),
  send_day date not null,
  sends integer not null check (sends between 0 and 10),
  last_sent_at timestamptz
);

alter table public.owner_email_challenges enable row level security;
alter table public.owner_mfa_sessions enable row level security;
alter table public.owner_email_send_limits enable row level security;

revoke all on public.owner_email_challenges, public.owner_mfa_sessions, public.owner_email_send_limits
  from public, anon, authenticated;
grant select, insert, update, delete on public.owner_email_challenges, public.owner_mfa_sessions,
  public.owner_email_send_limits to service_role;

create function public.owner_mfa_verified() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.owner_mfa_sessions
    where session_id = (select auth.jwt() ->> 'session_id') and user_id = (select auth.uid())
  );
$$;

create function public.owner_mfa_access() returns text
language sql stable security definer set search_path = ''
as $$
  select case
    when not exists (select 1 from public.shop_members where profile_id = (select auth.uid()))
      then 'SHOP_NOT_PROVISIONED'
    when not public.owner_mfa_verified() then 'MFA_REQUIRED'
    else 'VERIFIED'
  end;
$$;

revoke all on function public.owner_mfa_verified(), public.owner_mfa_access()
  from public, anon, authenticated;
grant execute on function public.owner_mfa_verified(), public.owner_mfa_access() to authenticated;

-- All pilot owner-data policies in 0004 resolve their shop scope through shop_members.
alter policy members_read_membership on public.shop_members
  using (profile_id = (select auth.uid()) and (select public.owner_mfa_verified()));

create function public.owner_mfa_send_state(p_email text, p_now timestamptz) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'sendsLeftToday', 10 - coalesce(
      (select sends from public.owner_email_send_limits
        where email = p_email and send_day = (p_now at time zone 'UTC')::date), 0
    ),
    'resendInSeconds', greatest(0, ceil(extract(epoch from (
      (select last_sent_at from public.owner_email_send_limits where email = p_email)
      + interval '60 seconds' - p_now
    )))::integer),
    'dailyResetInSeconds', ceil(extract(epoch from (
      (((p_now at time zone 'UTC')::date + 1)::timestamp at time zone 'UTC') - p_now
    )))::integer
  );
$$;

create function public.owner_mfa_reserve(
  p_user_id uuid, p_session_id text, p_email text, p_code_hash text
) returns jsonb
language plpgsql set search_path = ''
as $$
declare
  v_now timestamptz;
  v_day date;
  v_email text := lower(p_email);
  v_state jsonb;
begin
  insert into public.owner_email_send_limits (email, send_day, sends)
    values (v_email, (clock_timestamp() at time zone 'UTC')::date, 0)
    on conflict (email) do nothing;
  perform 1 from public.owner_email_send_limits where email = v_email for update;
  perform pg_advisory_xact_lock(hashtextextended(p_session_id, 0));
  v_now := clock_timestamp();
  v_day := (v_now at time zone 'UTC')::date;
  v_state := public.owner_mfa_send_state(v_email, v_now);

  if (v_state ->> 'sendsLeftToday')::integer = 0 then
    return jsonb_build_object('code', 'DAILY_LIMIT', 'retryAfterSeconds',
      greatest((v_state ->> 'dailyResetInSeconds')::integer, (v_state ->> 'resendInSeconds')::integer));
  end if;
  if (v_state ->> 'resendInSeconds')::integer > 0 then
    return jsonb_build_object('code', 'RATE_LIMITED', 'retryAfterSeconds',
      (v_state ->> 'resendInSeconds')::integer);
  end if;

  update public.owner_email_send_limits
    set sends = case when send_day = v_day then sends + 1 else 1 end,
      send_day = v_day, last_sent_at = v_now
    where email = v_email;
  insert into public.owner_email_challenges (session_id, user_id, code_hash, expires_at)
    values (p_session_id, p_user_id, p_code_hash, v_now + interval '10 minutes')
    on conflict (session_id) do update set user_id = excluded.user_id, code_hash = excluded.code_hash,
      expires_at = excluded.expires_at, attempts = 0;
  return jsonb_build_object('code', 'SENT');
end;
$$;

create function public.owner_mfa_verify(p_user_id uuid, p_session_id text, p_code_hash text)
returns jsonb
language plpgsql set search_path = ''
as $$
declare
  v_challenge public.owner_email_challenges%rowtype;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_session_id, 0));
  select * into v_challenge from public.owner_email_challenges
    where session_id = p_session_id and user_id = p_user_id;
  if not found then
    return jsonb_build_object('code', 'NO_ACTIVE_CODE');
  end if;
  if v_challenge.attempts >= 5 then
    return jsonb_build_object('code', 'TOO_MANY_ATTEMPTS');
  end if;
  if v_challenge.expires_at <= clock_timestamp() then
    return jsonb_build_object('code', 'CODE_EXPIRED');
  end if;
  if v_challenge.code_hash is distinct from p_code_hash then
    update public.owner_email_challenges set attempts = attempts + 1 where session_id = p_session_id;
    if v_challenge.attempts = 4 then
      return jsonb_build_object('code', 'TOO_MANY_ATTEMPTS');
    end if;
    return jsonb_build_object('code', 'CODE_INVALID', 'attemptsLeft', 4 - v_challenge.attempts);
  end if;

  delete from public.owner_email_challenges where session_id = p_session_id;
  insert into public.owner_mfa_sessions (session_id, user_id) values (p_session_id, p_user_id)
    on conflict (session_id) do nothing;
  return jsonb_build_object('code', 'VERIFIED');
end;
$$;

create function public.owner_mfa_cancel(p_session_id text, p_code_hash text)
returns void
language plpgsql set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_session_id, 0));
  delete from public.owner_email_challenges
    where session_id = p_session_id and code_hash = p_code_hash;
end;
$$;

revoke all on function public.owner_mfa_send_state(text, timestamptz),
  public.owner_mfa_reserve(uuid, text, text, text), public.owner_mfa_verify(uuid, text, text),
  public.owner_mfa_cancel(text, text)
  from public, anon, authenticated;
grant execute on function public.owner_mfa_send_state(text, timestamptz),
  public.owner_mfa_reserve(uuid, text, text, text), public.owner_mfa_verify(uuid, text, text),
  public.owner_mfa_cancel(text, text)
  to service_role;
