create table public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique check (email = lower(btrim(email)) and email <> ''),
  shop_name text not null,
  segment text not null check (segment in ('ice_cream_shop', 'instagram_seller', 'bakery', 'other')),
  website text,
  instagram_handle text,
  city text,
  source text not null default 'inbound' check (source in ('inbound', 'outbound')),
  status text not null default 'new' check (status in ('new', 'approved', 'rejected')),
  shop_id uuid references public.shops(id),
  created_at timestamptz not null default now(),
  consent_at timestamptz,
  unsubscribed_at timestamptz,
  check (status <> 'approved' or shop_id is not null)
);

create table public.lead_rate_limits (
  ip inet primary key,
  window_start timestamptz not null,
  hits integer not null
);

alter table public.leads enable row level security;
alter table public.lead_rate_limits enable row level security;
revoke all on public.leads, public.lead_rate_limits from public, anon, authenticated;
grant select, insert, update on public.leads to service_role;
grant select, insert, update, delete on public.lead_rate_limits to service_role;

create index lead_rate_limits_window_idx on public.lead_rate_limits(window_start);

create function public.consume_lead_rate_limit(client_ip inet) returns boolean
language plpgsql
set search_path = ''
as $$
declare
  bucket timestamptz := date_bin('15 minutes', statement_timestamp(), timestamptz '2000-01-01 UTC');
begin
  delete from public.lead_rate_limits where window_start < bucket - interval '15 minutes';

  insert into public.lead_rate_limits as rate (ip, window_start, hits)
    values (client_ip, bucket, 1)
  on conflict (ip) do update
    set window_start = excluded.window_start,
        hits = case when rate.window_start = excluded.window_start then rate.hits + 1 else 1 end
    where rate.window_start < excluded.window_start
      or (rate.window_start = excluded.window_start and rate.hits < 10);

  return found;
end;
$$;

revoke all on function public.consume_lead_rate_limit(inet) from public, anon, authenticated;
grant execute on function public.consume_lead_rate_limit(inet) to service_role;
