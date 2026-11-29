# Pickup ordering pilot contract

Use the Zod schemas and inferred types in [`src/lib/pilot/contract.ts`](src/lib/pilot/contract.ts).
The two [pilot fixtures](src/lib/pilot/fixtures.ts) let the storefront, checkout and owner work
independently of staging. Do not use the existing dashboard's demo provider for any pilot reads or writes.

| Surface | Boundary |
| --- | --- |
| Protected owner routes under `/pilot` | Use the authenticated Supabase session and `getOwnerPilotShop` from [`read.ts`](src/lib/pilot/read.ts). No shop ID from the route, no demo fallback; show setup help for an unprovisioned owner. |
| Feature-gated public `/order/[slug]` | Use `getPilotStorefront` from `read.ts`. The exact-slug query returns allowlisted details and available items only, or `null` for unknown or unpublished links. Do not list or index shops. TID-9 adds the narrow route exception to the auth proxy. |
| Guest checkout | TID-10 implements a server action taking `PilotCheckout` and returning `PilotCheckoutResult`. `PilotCart` is the shared cart shape. No public order lookup, client write or contact data in URLs, analytics or logs. |

Each shop configures one pickup window with a location, time zone, start, end, and cutoff.
Store offset-aware instants and display them in the shop's time zone. Cutoff is at or before the
start and exclusive: requests stop at the cutoff, or immediately when the shop pauses or unpublishes.
A published but closed or paused shop can still display its menu, not accept requests.

Owners may move `placed → accepted → ready → completed`, or cancel from `placed` or
`accepted` only. Filter owner updates on both order ID and expected current status; zero
matched rows is a stale or inaccessible order. The database checks transitions and stamps their times.
Only order status can be updated by an owner; prices, line names, pickup details and the USD total
are order snapshots. Payment is tracked separately from fulfillment as `paymentMethod: "pay_at_pickup"`;
there is no online payment or card collection.

## Staging provisioning

Migration `0004_pilot.sql` creates two unpublished placeholder shops with no memberships:
`pilot-staging-ice-cream` and `pilot-staging-cookies`. After the intended merchant signs up,
an operator assigns their profile using the privileged staging SQL console:

```sql
insert into public.shop_members (shop_id, profile_id)
select id, '<verified owner profile UUID>'::uuid
from public.shops
where slug = 'pilot-staging-ice-cream';
```

Repeat for the second shop and its own profile. A profile can belong to only one pilot shop.
There is no shop claiming. The merchant sets the window and menu before publishing.

## Checkout permission for TID-10

Use a dedicated server-only database role with EXECUTE on one audited checkout function and no table
privileges. The function should be `SECURITY DEFINER`, use an empty search path and fully qualified
objects, and revoke default execution from PUBLIC, anon, authenticated and service_role. Keep the
role credential in the server runtime only; no service-role or customer-facing writer. The migration
intentionally provides no checkout write function or role yet.

The transaction must resolve the slug, verify publication, pause, cutoff, item ownership and
availability, compare authoritative prices to the cart's expected prices, compute the USD total, and
insert the order and line snapshots atomically. A unique (shop, submission key) constraint allows
retrying the same request; a retry must return the original reference, not create another order.
The action rate-limits callers and returns only the reference, response window and payment method
on success. Show that payment is at pickup and that the request is not confirmed until the shop
contacts the customer.

## Checks

```sh
pnpm exec tsx --test src/lib/pilot/contract.test.ts
bash supabase/tests/run-pilot.sh
```

The Docker check uses a disposable PostgreSQL 17 database, minimal Supabase auth/role primitives,
and the full migration chain. It exercises the actual policies, permissions and constraints under
both owner identities and the guest role without connecting to staging.
