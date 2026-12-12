create or replace function public.owner_mfa_verify(p_user_id uuid, p_session_id text, p_code_hash text)
returns jsonb
language plpgsql set search_path = ''
as $$
declare
  v_challenge public.owner_email_challenges%rowtype;
  v_expected bytea;
  v_submitted bytea;
  v_diff integer := 0;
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

  v_expected := convert_to(v_challenge.code_hash, 'UTF8');
  v_submitted := convert_to(p_code_hash, 'UTF8');
  -- The application sends fixed-length SHA-256 hex digests. Compare every byte before testing equality.
  if octet_length(v_expected) is distinct from octet_length(v_submitted) then
    v_diff := 1;
  else
    for i in 0..octet_length(v_expected) - 1 loop
      v_diff := v_diff | (get_byte(v_expected, i) # get_byte(v_submitted, i));
    end loop;
  end if;
  if v_diff <> 0 then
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
