# Full-product design previews

The public, no-index design library is at `/design-system/screens`. All screens use the shared kit imported from `src/components/shared-kit/controls.tsx`, the existing brand fonts and tokens, and fictional fixtures in `src/lib/data/design-prototype.ts`.

This is a design handoff, **not an implementation of auth, RLS, payments, messaging, an agent backend or a consumer marketplace**. Production routes, Supabase setup and real shop records are untouched. The companion `uncharted-site` branch contains the matching kit; its marketing screens are owned by the Landing Site bot.

## Screen map

Each path below is relative to `/design-system/screens`. The catalog links to all of them.

| Screen | Path | Coverage |
| --- | --- | --- |
| Owner workspace | `/owner?role=owner` | Snapshot, next pickups, low stock, assistant entry, sales chart |
| Manager workspace | `/manager?role=manager` | Shift operations; no owner finances, team or assistant |
| Staff workspace | `/staff?role=staff` | Counter-first pickup and status progression; no financial amounts |
| Agent UI | `/agent?role=owner` | Web/text source, follow-up, pending/stop, per-answer activity trail, sources, recipe context, partial tool failure, approval/cancel |
| Orders | `/orders?role=manager` | Search, status tabs, order detail Drawer, next status action |
| Pickup | `/pickup?role=staff` | New → preparing → ready → collected; collected leaves active queue |
| Menu | `/menu?role=manager` | Availability specimen, recipe disclosure, editable name/price Sheet |
| Inventory | `/inventory?role=manager` | Counts, reorder points, low-stock flags, editable count Sheet |
| Operational reports | `/reports?role=manager` | Completed-order units and mix, with no owner financial fields |
| Financial reports | `/finance?role=owner` | Period selection, gross sales, AOV, contribution, ingredient margin, item table, chart and daily source table, fictional CSV export, sample Stripe payout and order-derived cash movement |
| Shop admin center | `/admin?role=owner` | Shop profile, hours, team/invite/role specimens, payout handoff, billing note, session and deletion confirmation specimens |
| Auth | `/auth` | Login/signup, generic magic-link response, expiry/resend, demo two-step/recovery/reset, role-specific next destination |
| Onboarding | `/onboarding` | Details, sample/CSV/later choice, import warning and review; no file is read |
| Shop menu | `/shop` | Fictional products, available/sold-out states, add to demo cart |
| Cart | `/cart` | Quantity/remove controls, empty state, integer-cent totals and illustrative tax |
| Checkout | `/checkout` | Fictional contact/pickup details, explicit simulation acknowledgment, no card collection, confirmation and shared in-memory staff handoff |
| Permission state | `/access?role=staff` | Clear owner-only denial and a route back to the selected role’s workspace |

## State and interaction contract

- Visible design controls select ready/loading/empty/load-failed specimens. The agent’s failure is a **partial answer with a failed tool**, not an invented forecast. Retry restores the ready specimen.
- Role selection is a public review control, never a claim of authenticated authorization. Owner-only screens are not rendered into manager/staff views, but all fixtures and code are public. Production must enforce shop-scoped RLS and server authorization before reading private data.
- React context carries the demo cart and new checkout order across client-side journey links. Reloading or using a full-page workspace navigation resets local specimens. No storage, network mutation, credentials or payment SDK is used.
- The checkout confirmation links to staff pickup in the same layout, so a reviewer can follow a fictional order through handoff. All order status progression is local and terminal states cannot advance.
- Financial cards, chart, item table, source table and CSV use the same integer-cent fixture model. Ingredient contribution is not profit. The payout estimate excludes reserves/disputes; order-derived cash movement is not a bank balance or Plaid integration.
- At mobile widths the workspace uses the shared left Sheet for navigation. Order detail uses Drawer; editing uses controlled Sheet. Shared controls keep their unconditional 44px minimum targets and focus behavior.
- No real account creation, email, SMS, bank connection, Stripe charge, deletion or permission grant occurs. Forms label consequential actions as demo/specimen/simulation.

## Verification

```sh
pnpm test:prototype # cart math/bounds, pickup transitions, visual role boundaries, financial reconciliation
pnpm test:kit
pnpm check:kit --peer ../uncharted-site
pnpm lint
pnpm build
```

Browser review should begin from the persistent **Design prototype · fictional data** banner and verify no sign-in or real shop data is required. Follow owner/manager/staff navigation, agent partial failure/stop/approval, admin invitation, period changes/CSV, and shop → cart → simulated checkout → staff pickup at desktop and mobile widths. Test evidence belongs in the Devin recording and PR, not committed media.
