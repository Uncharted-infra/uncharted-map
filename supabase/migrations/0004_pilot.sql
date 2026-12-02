create table public.shops (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (btrim(name) <> ''),
  pickup_location text not null default '',
  pickup_timezone text not null default 'UTC',
  pickup_starts_at timestamptz,
  pickup_ends_at timestamptz,
  order_cutoff_at timestamptz,
  response_minutes integer not null default 60 check (response_minutes > 0),
  published boolean not null default false,
  paused boolean not null default false,
  check (
    (pickup_starts_at is null and pickup_ends_at is null and order_cutoff_at is null)
    or (
      pickup_starts_at is not null and pickup_ends_at is not null and order_cutoff_at is not null
      and isfinite(pickup_starts_at) and isfinite(pickup_ends_at) and isfinite(order_cutoff_at)
      and order_cutoff_at <= pickup_starts_at and pickup_starts_at < pickup_ends_at
      and btrim(pickup_location) <> ''
    )
  ),
  check (
    (pickup_timezone = 'UTC' or pickup_timezone ~ '^[A-Za-z_]+/[A-Za-z0-9_+-]+(/[A-Za-z0-9_+-]+)?$')
    and timezone(pickup_timezone, '2000-01-01 00:00:00+00'::timestamptz) is not null
  ),
  check (not published or pickup_starts_at is not null)
);

create table public.shop_members (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  shop_id uuid not null references public.shops(id) on delete cascade
);
create index shop_members_shop_idx on public.shop_members(shop_id);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null check (btrim(name) <> ''),
  description text not null default '',
  price_cents integer not null check (price_cents >= 0),
  available boolean not null default true,
  unique (shop_id, id)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id),
  submission_key uuid not null,
  reference text not null unique default upper(left(replace(gen_random_uuid()::text, '-', ''), 12)),
  customer_name text not null check (btrim(customer_name) <> ''),
  customer_phone text not null check (btrim(customer_phone) <> ''),
  contact_consent boolean not null check (contact_consent),
  status text not null default 'placed' check (status in ('placed', 'accepted', 'ready', 'completed', 'cancelled')),
  total_cents integer not null check (total_cents >= 0),
  currency text not null default 'USD' check (currency = 'USD'),
  payment_method text not null default 'pay_at_pickup' check (payment_method = 'pay_at_pickup'),
  pickup_location text not null check (btrim(pickup_location) <> ''),
  pickup_timezone text not null,
  pickup_starts_at timestamptz not null,
  pickup_ends_at timestamptz not null,
  placed_at timestamptz not null default now(),
  accepted_at timestamptz,
  ready_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  check (isfinite(pickup_starts_at) and isfinite(pickup_ends_at) and pickup_starts_at < pickup_ends_at),
  unique (shop_id, submission_key),
  unique (shop_id, id)
);
create index orders_shop_placed_idx on public.orders(shop_id, placed_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null,
  order_id uuid not null,
  item_id uuid not null,
  name text not null check (btrim(name) <> ''),
  qty integer not null check (qty between 1 and 99),
  unit_price_cents integer not null check (unit_price_cents >= 0),
  foreign key (shop_id, order_id) references public.orders(shop_id, id) on delete cascade,
  foreign key (shop_id, item_id) references public.menu_items(shop_id, id),
  unique (shop_id, order_id, item_id)
);

alter table public.shops enable row level security;
alter table public.shop_members enable row level security;
alter table public.menu_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

revoke all on public.shops, public.shop_members, public.menu_items, public.orders, public.order_items
  from public, anon, authenticated;
grant select on public.shops, public.shop_members, public.menu_items, public.orders, public.order_items
  to authenticated;
grant update (name, pickup_location, pickup_timezone, pickup_starts_at, pickup_ends_at,
  order_cutoff_at, response_minutes, published, paused) on public.shops to authenticated;
grant insert (shop_id, name, description, price_cents, available),
  update (name, description, price_cents, available) on public.menu_items to authenticated;
grant update (status) on public.orders to authenticated;

-- Checkout will be an atomic function, not service-role table writes.
revoke insert, update, delete, truncate on public.orders, public.order_items from service_role;

create policy members_read_membership on public.shop_members for select to authenticated
  using (profile_id = (select auth.uid()));

create policy members_read_shop on public.shops for select to authenticated
  using (id in (select shop_id from public.shop_members));
create policy members_update_shop on public.shops for update to authenticated
  using (id in (select shop_id from public.shop_members))
  with check (id in (select shop_id from public.shop_members));

create policy members_read_menu on public.menu_items for select to authenticated
  using (shop_id in (select shop_id from public.shop_members));
create policy members_insert_menu on public.menu_items for insert to authenticated
  with check (shop_id in (select shop_id from public.shop_members));
create policy members_update_menu on public.menu_items for update to authenticated
  using (shop_id in (select shop_id from public.shop_members))
  with check (shop_id in (select shop_id from public.shop_members));

create policy members_read_orders on public.orders for select to authenticated
  using (shop_id in (select shop_id from public.shop_members));
create policy members_update_order_status on public.orders for update to authenticated
  using (shop_id in (select shop_id from public.shop_members))
  with check (shop_id in (select shop_id from public.shop_members));
create policy members_read_order_items on public.order_items for select to authenticated
  using (shop_id in (select shop_id from public.shop_members));

create function public.set_pilot_order_status_time()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  case
    when old.status = 'placed' and new.status = 'accepted' then new.accepted_at := statement_timestamp();
    when old.status = 'accepted' and new.status = 'ready' then new.ready_at := statement_timestamp();
    when old.status = 'ready' and new.status = 'completed' then new.completed_at := statement_timestamp();
    when old.status in ('placed', 'accepted') and new.status = 'cancelled' then
      new.cancelled_at := statement_timestamp();
    else raise exception 'Invalid pickup order transition' using errcode = '23514';
  end case;
  return new;
end;
$$;
revoke all on function public.set_pilot_order_status_time() from public, anon, authenticated;

create trigger pilot_order_status_time before update of status on public.orders
  for each row execute function public.set_pilot_order_status_time();

-- The public interface is an exact-slug lookup, not a browsable view or table.
create function public.get_pilot_storefront(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'slug', s.slug,
    'name', s.name,
    'pickupWindow', jsonb_build_object(
      'location', s.pickup_location, 'timezone', s.pickup_timezone,
      'startsAt', s.pickup_starts_at, 'endsAt', s.pickup_ends_at, 'cutoffAt', s.order_cutoff_at
    ),
    'responseMinutes', s.response_minutes,
    'acceptingOrders', not s.paused and statement_timestamp() < s.order_cutoff_at,
    'paymentMethod', 'pay_at_pickup',
    'currency', 'USD',
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'name', m.name, 'description', m.description, 'priceCents', m.price_cents
      ) order by m.name, m.id)
      from public.menu_items m where m.shop_id = s.id and m.available
    ), '[]'::jsonb)
  )
  from public.shops s
  where s.slug = p_slug and s.published;
$$;
revoke all on function public.get_pilot_storefront(text) from public, anon, authenticated;
grant execute on function public.get_pilot_storefront(text) to anon, authenticated;

-- Inert staging fixtures. Provision memberships against actual profile IDs separately.
insert into public.shops (slug, name) values
  ('pilot-staging-ice-cream', 'Pilot Staging Ice Cream'),
  ('pilot-staging-cookies', 'Pilot Staging Cookies');
