# AGENTS.md — uncharted-map (owner dashboard + auth)

## Project overview

**map.uncharted.sh** — the shop-owner app for Uncharted. Auth, onboarding, and the insights dashboard that is the product's v1 wedge: **turn a shop's sales data into comprehension** — best sellers, slow days, reorder needs, and what flavors to invent next.

Stack: Next.js 16 (App Router) + React 19 + Tailwind v4 + TypeScript strict + Supabase (`@supabase/ssr`). pnpm. Dev on **:3001**.

The owner should feel like they gained a business brain, not another admin panel:

- `/login` `/signup` — Supabase auth (magic link recommended; Google OAuth optional).
- `/onboarding` — claim or create a shop.
- `/dashboard` — today snapshot: sales, top item, orders, week sparkline.
- `/dashboard/orders` — order queue with status transitions.
- `/dashboard/menu` — menu items, availability toggles.
- `/dashboard/inventory` — stock levels, low-stock flags, reorder suggestions from sales velocity.
- `/dashboard/insights` — **the wedge**: best sellers, daypart heatmap, flavor-trend scores, "flavor lab" suggestions.
- `/dashboard/settings` — shop profile, hours, payout (Phase 6).

**This app owns all secrets.** Supabase keys, auth cookie domain (`.uncharted.sh`), Stripe keys later. Nothing sensitive belongs on the site app.

### Data layer

Same contract as the site: `src/lib/data/` provider interface. `MockProvider` serves seeded Alpharetta data (90 days of `sales_daily` etc.); `SupabaseProvider` swaps in Phase 4 behind an env flag. Dashboard pages must work fully on mock data.

### Design rules

- Design source of truth: [`../docs/design-system.md`](../docs/design-system.md). Tokens duplicated in `src/app/globals.css` — keep in sync with the site app's copy.
- The dashboard is data-dense but stays playful: neobrutalist — white cards with 2px black borders and hard 4px shadows on a sand canvas, red main + blue accent for series/status, mono font for numbers/labels, no generic SaaS gray.
- Charts: Recharts. Keep charts flat and legible — no gradients-as-decoration. Flat fills only; black outlines on bars.

## Project structure

- `src/app/` - App Router routes: `/login`, `/signup`, `/onboarding`, `/dashboard/*`
- `src/components/` - UI and auth forms
- `src/lib/data/` - data provider interface (`MockProvider`, `SupabaseProvider`) and zod schemas
- `src/lib/supabase/`, `src/lib/auth/`, `src/proxy.ts` - Supabase clients, auth, session proxy
- `supabase/migrations/` - database schema and RLS
- No `tests/` yet; the test harness is @devin's to add.

## Setup & build

```bash
pnpm install           # pnpm 12 may exit 1 on ignored builds (unrs-resolver); lint/build still work
pnpm dev               # http://localhost:3001
pnpm build
```

## Testing

```bash
pnpm lint              # eslint
pnpm build             # also typechecks (TypeScript strict)
# no test suite yet: when @devin adds one, add `pnpm test` and the single-test command here
```

- `pnpm lint` + `pnpm build` (and tests once they exist) must pass before committing.
- Run `pnpm dev` on :3001 and verify in the browser.
- Never delete, weaken, or rewrite a test to make a change pass.
- Do not claim that an interrupted or timed-out run passed.

## Code style

- Linter: ESLint (`pnpm lint`). Run it; do not hand-format.
- TypeScript strict, zod at data boundaries. Simplicity first; minimal diff; root causes, not patches.
- Follow the patterns already in neighboring files.
- Do not add comments that restate the code.
- Do not reformat code you are not otherwise changing.

## Git workflow

- Branch from `main`; PRs target `main`.
- Commit format: Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, ...), with the Linear issue ID in the PR title.
- **Always commit, push, and open a PR for your work** — every PR gets a Vercel preview link, which is how Ayush reviews it.
- **Never merge to `main`** and never push or force-push to `main`. Ayush reviews the previews and picks what to merge.
- All CI checks (incl. the Vercel preview build) must pass before a PR is ready.

## Cursor + Devin coordination

Two agents work these repos in parallel. **Linear is the single source of truth** ([Uncharted project](https://linear.app/tidewater-labs/project/uncharted-a87adf87af9c)); nobody works on anything that is not a Linear issue in today's approved plan.

### Who owns what

| Agent | Owns | Never touches |
|---|---|---|
| **@cursor** (Cursor automation) | Pure frontend: pages, components, styling, copy, client-side state, wiring UI to the data shapes given in its issue. | Data providers, Supabase/migrations, auth, API routes, secrets, test harness. |
| **@devin** (PM's Devins) | Backend and test harness: `src/lib/data/` providers and zod schemas, Supabase schema/RLS, auth, API routes, tests and test tooling. | Visual/UI work beyond what a test or a data contract needs. |

Each Linear build issue is split into a backend issue (@devin) and a frontend issue (@cursor). The frontend issue carries the API and data shapes it builds against, so Cursor can start on mock data before the backend lands.

### Morning email = the work order

Every morning the PM sends the approved plan to ayush@uncharted.sh. That email is each agent's instructions for the day:

- The body is split into an `@cursor` section and an `@devin` section. Each agent reads **only its own section**.
- Inside a section, each command set (one task: Linear issue, repo, branch, what to do, done-when) is separated by a line of exactly `-----`. Take them top to bottom, one at a time.
- If a command set depends on the other agent's work, it says so (`depends on: <branch or Linear issue>`).

Example:

```
@cursor
Linear: UNC-12 frontend — Inventory low-stock badges
Repo: uncharted-map  Branch: cursor/unc-12-low-stock-badges
Data shape: InventoryItem { id, name, onHand, reorderAt } from dataProvider.listInventory()
Done when: badges render on mock data; pnpm lint + pnpm build pass
-----
Linear: UNC-14 frontend — ...

@devin
Linear: UNC-12 backend — listInventory() in MockProvider + SupabaseProvider
Repo: uncharted-map  Branch: devin/unc-12-inventory-provider
Done when: provider + zod schema + tests pass
-----
Linear: UNC-15 backend — ...
```

### Branches and worktrees

- Never work on `main` and never share a branch. Cursor uses `cursor/<linear-id>-<slug>`; Devin uses `devin/<linear-id>-<slug>`.
- Each agent works in **its own git worktree**, so the two never trample each other's checkout:
  `git worktree add ../<repo>-cursor -b cursor/<linear-id>-<slug> origin/main` (Devin: `../<repo>-devin`, `devin/...`).
- Before starting each command set: `git fetch origin` and look at what the other agent has pushed (`git log origin/main..origin/<their-branch>`) so you build on the current contract.

### Push, check each other, merge

1. Commit small, focused commits; run `pnpm lint` + `pnpm build` (and tests when present) before pushing.
2. Push your branch and open a PR to `main` titled with the Linear issue ID; link the PR on the Linear issue.
3. Review the other agent's open PR for the same Linear issue: Devin checks that Cursor's UI uses the agreed data shapes; Cursor checks that Devin's provider output renders. Leave comments on the PR, never push to the other agent's branch.
4. When frontend depends on backend, the backend PR merges first; the frontend branch then rebases on `origin/main`.
5. **Ayush merges.** He reviews each PR's Vercel preview and picks what to merge; agents never merge.
6. Anything blocked or unclear goes on the Linear issue and into the PM's EOD report — not improvised.

## Boundaries

- Do not modify unrelated files or widen scope beyond the command set you were given.
- Do not add dependencies without asking.
- Never commit secrets, API keys, or .env files.
- RLS: owner rows scoped via `shop_members`; never query with the service key from the client.
- If a command fails, report the failure. Do not guess or present assumptions as confirmed results.
