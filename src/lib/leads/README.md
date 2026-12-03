# Approve a signup

In the staging Supabase SQL editor, run this against an existing shop (Backend owns shop creation). Replace the example email and shop ID. One returned row means the signup was approved; zero means the email was not found.

```sql
update public.leads
set status = 'approved', shop_id = '00000000-0000-0000-0000-000000000000'
where email = lower(btrim('owner@example.com'))
returning id, shop_id;
```

Backend can call `getApprovedLeadByEmail` from `@/lib/leads/server` with the verified Google email. It returns `{ id, email, shop_id }` for an approved lead, or `null` otherwise. A database error throws; it is not treated as a missing lead.
