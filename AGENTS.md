# AGENTS.md — Uncharted

This one file is shared, word for word, by both Uncharted repos (GitHub org `Uncharted-infra`). If you change it, make the same change in the other repo.

## Which repo to work in

The product is split across two repos so every agent knows where its work goes. Decide the repo first.

| Repo | Role | Work that goes here | Dev port |
|---|---|---|---|
| `uncharted-map` | **The owner dashboard app** (map.uncharted.sh), front and back end. | All dashboard screens (dashboard, agent UI, harness UI), plus the harness layer, data (providers, zod schemas, Supabase schema/RLS/migrations), auth, API routes, secrets, and their tests. | :3001 |
| `uncharted-site` | **The public landing site only** (uncharted.sh). | Landing, `/product`, `/use-cases`, `/pricing`, `/shop`, nav, copy. No dashboard screens, no secrets, no auth, no direct database access. | :3000 |

- Anything a signed-in owner sees or uses goes in `uncharted-map`. Only public marketing pages go in `uncharted-site`.
- The site only links into the map app (via `NEXT_PUBLIC_MAP_ORIGIN`).
- Keep it to these two repos. Add a new repo only to deploy another app under the `uncharted.sh` domain, and only with Ayush's OK.
- One PR touches one repo. If a feature needs both, open one PR in each and link them.

## Project overview

Uncharted is a **platform for independent sweets-shop owners**, not a physical store and (for now) not a consumer ordering marketplace. Its v1 wedge is **turning a shop's sales data into comprehension**: best sellers, slow days, reorder needs, and what flavors to invent next. Linear is the single source of truth for work: [Uncharted project](https://linear.app/tidewater-labs/project/uncharted-a87adf87af9c).

Shared stack: Next.js 16 (App Router), React 19, Tailwind v4, TypeScript strict, zod, pnpm. `uncharted-map` adds Supabase (`@supabase/ssr`) and Recharts; `uncharted-site` uses shadcn/ui (base-nova, Base UI primitives).

### uncharted-site (landing site)

The public site's job is owner acquisition. Copy is **geo-agnostic**: any sweets shop can sign up, so do not add city or neighborhood references.

- `/`: landing. Owner-first pitch: hero + product-mock dashboard preview, flavor-trend marquee, how-it-works, network insights, CTA.
- `/product`: module tour (Overview, Orders, Inventory, Flavor Lab) built from the demo cards + how-it-works steps.
- `/use-cases`: by shop type (tabs with a "day at the counter" timeline) and by job (cards linking into `/product`).
- `/pricing`: free-while-building plan, early shop promise, roadmap, pricing FAQ.
- `/shop`: redirects to the door demo (`/#door`).
- Nav: Uncharted · Home · Product · Use cases · Pricing · Log in (links collapse into a menu below `sm`).
- All conversion CTAs point to the map app: `/dashboard` (demo), `/signup` (CTA label: "Sign up", never "Claim your shop"), `/login`.
- Consumer marketplace routes (`/shops`, `/cart`, `/checkout`, `/flavors`, `/owners`) were built and then **cut**. Do not restore them without Ayush's direction. The seed data layer stays for future reuse.
- **No secrets on this app.** No Supabase keys and no auth callbacks. Login and account links go to `NEXT_PUBLIC_MAP_ORIGIN`. Guest-first UX.

### uncharted-map (owner dashboard)

The owner should feel like they gained a business brain, not another admin panel.

- `/login` `/signup`: Supabase auth (magic link recommended; Google OAuth optional).
- `/onboarding`: claim or create a shop.
- `/dashboard`: today snapshot: sales, top item, orders, week sparkline.
- `/dashboard/orders`: order queue with status transitions.
- `/dashboard/menu`: menu items, availability toggles.
- `/dashboard/inventory`: stock levels, low-stock flags, reorder suggestions from sales velocity.
- `/dashboard/insights`: **the wedge**: best sellers, daypart heatmap, flavor-trend scores, "flavor lab" suggestions.
- `/dashboard/settings`: shop profile, hours, payout (Phase 6).
- **This app owns all secrets**: Supabase keys, auth cookie domain (`.uncharted.sh`), and later Stripe keys.

### Data layer (both repos)

`src/lib/data/` is the only way components read data. `MockProvider` serves zod-validated seed data (fictional Alpharetta shops, 90 days of `sales_daily` etc.). `SupabaseProvider` arrives behind an env flag. Pages must work fully on mock data. Never fetch Supabase or hardcode shop data in components.

### Design rules (both repos)

- Design source of truth: `docs/design-system.md` (not in these repos yet). Tokens are duplicated in each repo's `src/app/globals.css`; keep the two copies in sync.
- Neobrutalist: sand canvas (#F3E5C8), black ink, 2px black borders with hard 4px offset shadows, red main (#FF4B4B), blue accent (#3D8BFF), white cards. Bold and playful, with chunky type. No gradients, no blur, no generic SaaS gray.
- Fonts: Bricolage Grotesque (display/heading), Instrument Sans (body), Space Mono (prices, labels, numbers). Do not add others.
- Site components: shadcn/ui in `src/components/ui/`, added via `pnpm dlx shadcn@latest add <component>`.
- Map charts: Recharts, flat and legible: flat fills, black outlines on bars, no decorative gradients.
- The brand name is **Uncharted**, never "Uncharted Sweets". No Slice branding or references. Seeded shops are fictional; never list real businesses without permission.

## Project structure

- `src/app/`: App Router routes (see the route lists above)
- `src/components/`: UI and site sections (site: shadcn primitives in `src/components/ui/`; map: also auth forms)
- `src/lib/data/`: data provider interface, mock seed data, zod schemas
- map only: `src/lib/supabase/`, `src/lib/auth/`, `src/proxy.ts` (Supabase clients, auth, session proxy); `supabase/migrations/` (schema + RLS)
- No `tests/` yet in either repo.

## Setup & build

```bash
pnpm install           # pnpm 12 may exit 1 on ignored builds (unrs-resolver); lint/build still work
pnpm dev               # site: http://localhost:3000, map: http://localhost:3001
pnpm build
```

`uncharted-map` with no Supabase env vars skips auth and serves mock data only (see `.env.example`).

## Testing

```bash
pnpm lint              # eslint
pnpm build             # production build
pnpm test:kit          # shared-kit parity and drift guard
# Single shared-kit test:
pnpm exec node --test --test-name-pattern="contract copies must agree" scripts/check-shared-kit.test.mjs

# uncharted-map only:
pnpm typecheck         # TypeScript strict
pnpm test              # harness and environment tests
pnpm check:env         # check public names and client/server env boundaries
# Single test file:
pnpm exec node --import tsx --import ./scripts/assert-test-env.ts --test path/to/file.test.ts
```

- All checks for the repository must pass before committing.
- Run `pnpm dev` and check the change in the browser.
- Never delete, weaken, or rewrite a test to make a change pass.
- Do not claim that an interrupted or timed-out run passed.

## Code style

- Linter: ESLint (`pnpm lint`). Run it; do not hand-format.
- TypeScript strict, zod at data boundaries. Simplicity first: minimal diff, root causes, not patches.
- Follow the patterns already in neighboring files.
- Do not add comments that restate the code.
- Do not reformat code you are not otherwise changing.

## Git workflow

- Branch from `main`; PRs target `main`. One branch per change; never share a branch with another agent.
- Commit format: Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, ...). Put the Linear issue ID in the PR title.
- **Always commit, push, and open a PR for your work.** Each PR gets a Vercel preview link, which is how Ayush reviews it.
- **Never merge to `main`, and never push or force-push to `main`.** Ayush reviews the previews and picks what to merge.
- Run `git branch --show-current` before you commit, and push with an explicit `git push origin <branch>`.
- All CI checks (including the Vercel preview build) must pass before a PR is ready.

## Boundaries

- Do not modify unrelated files or widen scope beyond the request.
- Do not add dependencies without asking.
- Never commit secrets, API keys, or .env files. Secrets live only in `uncharted-map`.
- RLS (map): owner rows are scoped via `shop_members`; never query with the service key from the client.
- If a command fails, report the failure. Do not guess or present assumptions as confirmed results.
