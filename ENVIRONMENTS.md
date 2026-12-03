# Environments

| Environment | Supabase | Configuration |
| --- | --- | --- |
| Local / Vercel Development | Mock by default; `uncharted-staging` when needed | Local `.env.local` or Vercel Development variables; never use production credentials locally. |
| Vercel Preview | `uncharted-staging` only | Set the staging project URL and publishable key in the Preview scope. Keep auth cookies host-only. |
| Vercel Production | Production (`yomiiwhwkconblcxweyj`) | Set the production URL and publishable key in the Production scope. The shared cookie domain is `.uncharted.sh`. |
| GitHub Actions | Mock | No Supabase variables or secrets. |

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` as a pair from the same project. Vercel sets `VERCEL_ENV`; leave it unset locally. The [env inventory](.env.example) lists the app origins and optional credentials. Put a service-role key in the server-only scope for its matching project only if needed. Use test provider credentials in Development/Preview and live credentials only in Production. Never add privileged keys to `NEXT_PUBLIC_*` variables or reuse production credentials in staging. `STAGING_DB_URL` is for the operator's local shell only, not the app or Vercel.

## Provision staging (Ayush)

1. In the [Supabase dashboard](https://supabase.com/dashboard/new), create a separate Free-tier project named `uncharted-staging`. Save its database password in your password manager; do not copy any production rows.
2. After `pnpm install --frozen-lockfile`, obtain the **staging** connection URL from the project's **Connect** panel. Use the session pooler if the direct connection is not reachable. Supply `STAGING_DB_URL` through your shell environment or secret manager, not as an argument. With a password-less URL, supply the password separately via `PGPASSWORD`. The script passes the password to the pinned Supabase CLI only through `PGPASSWORD` and refuses the production project ref. URL query options are limited to `sslmode` and `sslrootcert`. Run `./scripts/staging-db-push.sh --dry-run` to preview pending migrations, then `./scripts/staging-db-push.sh` to confirm interactively or `./scripts/staging-db-push.sh --yes` to apply without prompting. Applying without an interactive terminal requires `--yes`; a dry run does not. Unset both variables after use.
3. The TID-6 migration [`supabase/migrations/0004_pilot.sql` in PR #8](https://github.com/Uncharted-infra/uncharted-map/pull/8/files) seeds `pilot-staging-ice-cream` and `pilot-staging-cookies`. After #8 merges, run the same command from a checkout that includes the migration and verify those two slugs in staging. Do not replace the seed with a production export.
4. In the map project's **Settings → Environment Variables** in Vercel, set the staging public URL/key in **Preview** and keep the production pair in **Production** only. Under Supabase **Authentication → URL Configuration**, allow the staging preview's auth callback URL. Redeploy the preview and confirm it can sign in against staging.

`pnpm test` does not load local dotenv files and rejects an exported `NEXT_PUBLIC_SUPABASE_URL` pointing to production before tests run.
