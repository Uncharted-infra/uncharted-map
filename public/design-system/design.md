# Uncharted — shared component contract

**Status: code-first component contract.** Ayush chose implementation in code; Figma is reference only and is not modified. The interactive library is `/design-system` in both apps. Shared files are byte-identical, versioned in `shared-kit.manifest.json`, checked by `pnpm check:kit`, and verified before every build. New product screens are design prototypes, not production authentication, payments or access-control implementations.

## 1. One system, two apps

Uncharted is a platform for independent sweets-shop owners. The public website acquires owners; the signed-in app helps a shop understand sales and run daily work. Use one vocabulary, component geometry, typography, palette, and interaction model across both.

| Source | Use | Do not do |
| --- | --- | --- |
| [neobrutalism.com](https://neobrutalism.com/) | Sand canvas, hard shadows, black outlines, existing shadcn-compatible recipes | Replace the current brand or import a second theme |
| [UI SDK](https://ui-sdk.dev/docs) | Interaction references for lists, popup positioning, keyboard navigation, fields and selection | Add a second primitive/provider stack merely to match the reference |
| [affectUI](https://www.affectui.com/) | Agent answers, findings, operational trails, composer, approval/status composition | Import its visual theme, fake AI activity, or expose private model reasoning |
| [Existing Figma](https://www.figma.com/design/ix7so9NqETjRhwY5VzpduF) + repository UI | Preserve and reconcile local assets before adding new families | Duplicate working Buttons, Cards, Inputs or typography under competing names |

Keep Base UI/native semantic primitives already used in the repos. These references guide a shared design, not three dependencies to install. No new dependency or paid service is authorized by this document.

### Product boundaries

| Location | Contains |
| --- | --- |
| `Uncharted-infra/uncharted-site` / `uncharted.sh` | Home, Platform, Pricing, public nav, owner acquisition; links to the map app |
| `Uncharted-infra/uncharted-map` / `map.uncharted.sh` | Auth, onboarding, dashboard, agent/harness UI, shop settings, roles, reports, orders, pickup, backend |

Shop/cart/checkout are explicitly requested design prototypes in map’s isolated design namespace; do not restore production marketplace or payment routes. Orders/pickup remain shop operations in the map app. Keep public copy geo-agnostic. Brand: **Uncharted**, never “Uncharted Sweets.” Use fictional sample shop data only. Admin center means **this shop’s settings**, not a platform-wide administrator console.

## 2. Foundations

### Color and semantic aliases

The first six colors already exist in both codebases and Figma. Preserve these primitive values. The foreground corrections below are semantic changes, not new brand colors.

| Primitive | Value | Semantic use |
| --- | --- | --- |
| Sand | `#F3E5C8` | `--background`; page canvas |
| Deep sand | `#E6D2A6` | `--sand-deep`, muted surface, sidebar, disabled surface |
| White | `#FFFFFF` | `--secondary-background`, cards, fields, popovers |
| Black | `#000000` | Foreground, outlines, focus ring, hard shadow |
| Red | `#FF4B4B` | `--main`, primary action, explicit attention/destructive surfaces |
| Blue | `#3D8BFF` | `--blue`, informational emphasis, selected navigation |

**Shared accessibility correction:** set `--main-foreground` and `--sidebar-primary-foreground` to black in both repositories; retain `--blue-foreground: #000000`. Figma semantic aliases remain reference-only. This automatically corrects buttons, red badges, text selection and selected table rows that consume these tokens. Do not change the white primitive or create a second action-text token. These foreground corrections are implemented in the shared CSS.

Contrast: black/red ≈ **6.36:1**, black/blue ≈ **6.34:1**. White/red and white/blue ≈ **3.3:1**, insufficient for normal 14px button/badge text. White-on-black is valid. All meaningful text on sand, white, red and blue uses black. Links are black and underlined; blue is a surface/accent, not small text. State labels and icons carry meaning in addition to color.

### Geometry and spacing

| Token | Value | Use |
| --- | --- | --- |
| `--radius-base` / `--radius` | `8px` | Buttons, fields, cards, menus, dialogs |
| Border | `2px solid #000` | Shared visible control/card boundaries |
| `--shadow` | `4px 4px 0 0 #000` | Resting interactive cards/actions; no blur |
| Large shadow | `8px 8px 0 0 #000` | Occasional hero/product preview only |
| Focus | `2px solid #000`, `2px` offset | Keyboard focus, independent of shadow |
| Spacing scale | `4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96px` | Shared spacing vocabulary |
| Inline gap | `8px` | Icon/label, adjacent small controls |
| Field gap | `8px` | Label/control/help; `24px` between form fields |
| Card padding | `24px` default; `16px` compact | Existing Card default/sm intent |
| Touch target | At least `44 × 44px` | Product standard on every pointer type, not a claim that every WCAG AA target must be 44px |

No gradients, translucent gray panels, blurred shadows, ornamental chart gradients or a new dark theme. The current generated `.dark` CSS does not define a reviewed second Uncharted theme; design this pilot in light mode.

### Typography

Use only Bricolage Grotesque, Instrument Sans, Space Mono. Font fallback belongs in code; Figma uses the actual installed family. Do not use synthetic bold. Body copy is sentence case; uppercase is limited to short mono metadata. Keep financial units and numeric columns tabular and right-aligned.

| Role | Family / weight | Size / line height | Mapping |
| --- | --- | --- | --- |
| Oversized display | Bricolage Grotesque / 800 | `96/96px` | Existing `Display/2XL`; optional short desktop hero only |
| Display | Bricolage Grotesque / 800 | `72/72px` | Existing `Display/XL` |
| Website hero | Bricolage Grotesque / 800 | `64/68px` desktop; `40/44px` mobile | Proposed `Shared/Hero`, responsive sizes |
| Website section | Bricolage Grotesque / 800 | `48/48px` desktop; `32/40px` mobile | Existing `Heading/H2` desktop |
| App page title | Bricolage Grotesque / 800 | `32/40px`; `28/36px` mobile | Proposed `Shared/Page title` |
| Panel title | Bricolage Grotesque / 800 | `24/32px` | Existing `Heading/H3` |
| Small panel title | Bricolage Grotesque / 800 | `20/28px` | Match existing H4 after checking style line height |
| Body | Instrument Sans / 500 | `16/26px` | Existing `Body/Base` |
| Dense body / control | Instrument Sans / 500 | `14/20px` | Existing `Body/Small` |
| Emphasis / field label | Instrument Sans / 700 | `14/20px` | Existing `Body/Small Bold` |
| Supporting text | Instrument Sans / 500 | `12/16px` | Existing `Body/XS` |
| Metadata / status | Space Mono / 700 | `12/16px` | Existing `Mono/Caption` |
| Price | Space Mono / 700 | `14/20px` | Existing `Mono/Price`; verify style before altering it |
| Metric | Space Mono / 700 | `32/40px` | Proposed `Shared/Metric` |

Use 16px field text on touch/mobile to avoid input zoom. Never place critical instructions, statuses or financial amounts in the existing 10/11px micro styles. Cap ordinary prose around 65 characters per line. Headings grow vertically; never clip copy to preserve an arbitrary height.

## 3. Shared controls

### Button: geometry, variants and states

Preserve the existing size API and variant names. Width is content-driven. The measured Figma widths (`63/73/81/113px`) describe the sample label, not fixed component widths.

| Existing size | Height | Horizontal padding | Text | Icon |
| --- | --- | --- | --- | --- |
| `xs` | `44px` minimum | `10px` | `12/16px` | `14px` |
| `sm` | `44px` minimum | `12px` | `14/20px` | `16px` |
| `default` | `44px` minimum | `16px` | `14/20px` | `16px` |
| `lg` | `44px` | `32px` | `14/20px` | `16px` |
| `icon-xs / icon-sm / icon / icon-lg` | `44px` square minimum for every alias | Centered | Accessible name required | `14 / 16 / 16 / 16px` |

Every shared interactive control uses at least a 44 × 44px target on every pointer type, including portal footers. Compact size names retain their typography/padding but no longer reduce the target. Checkbox/radio indicators remain 20px inside real 44px native inputs and clickable labels. Do not rely on pointer-coarse CSS for target geometry. Labels use Instrument Sans 500, never all-caps mono. Use an anchor for navigation and a button for an action.

| Variant | Appearance / intended use |
| --- | --- |
| `default` | Red, black text, black border, 4px shadow; one clear primary action per local group |
| `neutral` | White, black text, same border/shadow; secondary action |
| `noShadow` | Red with border but no resting shadow; use sparingly in dense compositions |
| `reverse` | Red, no resting shadow; existing inverse-motion recipe; not the default new product action |
| Destructive intent | Reuse red geometry; explicit label such as “Remove member” plus confirmation when consequential; not a competing brand variant |
| Text link | Black underlined text; optional arrow, no fake button shell |

| State | Visible rule | Behavior |
| --- | --- | --- |
| Rest | Base variant | Action available |
| Hover | Existing default/neutral translate `+4,+4px`, shadow removed | Pointer only; no layout reflow |
| Pressed | Same depressed endpoint with a distinct 2px inset black rim; no extra scale | Pointer and keyboard activation |
| Focus-visible | Separate 2px ring/2px offset | Remains visible against red, blue, white and sand |
| Disabled | Deep sand, black label, dashed 2px border, no shadow; no global opacity wash | Native disabled; contextual reason outside the button when needed |
| Loading | Width stable, 16px indicator + action-specific “Saving…” or “Sending…” | `aria-busy`; prevent duplicate submissions; completion/error announced |

Disabled rendering replaces the previous `opacity-50` in the shared Button; loading labels remain visible. With reduced motion, remove movement/spinning but retain a visible pending label. Use 120ms transitions for controls; no waiting animation after an operation completes.

### Field / form

One form field consists of persistent label, control, optional help and error. Control height is always at least 44px, white surface, 2px black border, 8px radius, 12px horizontal padding. Use a real label and stable IDs. Required is stated in text. Placeholder never substitutes for label.

States: rest; focus-visible ring; invalid with an error icon + specific correction beneath; disabled with explicit unavailable context; read-only visually stable and copyable. Preserve user input on errors. A failed submit focuses the error summary or first invalid field. Associate help/error with `aria-describedby`; use `aria-invalid` for validation. Do not preemptively mark untouched fields invalid.

**Reconciled drift:** the previous site Input was a 32px, 1px-border recipe; map Input was 40px with a 2px border. Both now use the same 44px native Input recipe, 2px border, readable disabled state and associated Field labels/help/errors. Touch controls in the gallery are at least 44px; field text is 16px on mobile.

### Primitive inventory and behavior contract

The Figma file already includes Button, Badge, Price, Separator, Card, Input, Accordion, Table, Marquee, icons, Label, Checkbox, Radio, Switch, Avatar, Textarea, Progress, Skeleton, menus/select, tabs, Dialog, Popover, Tooltip, Alert and Toast. The code-first gallery now exposes these recipes in both repositories; Figma canvas presence alone is not the implementation source.

| Component | Shared visual / interaction contract |
| --- | --- |
| Card | White, 2px border, 4px hard shadow, 24px padding; compact 16px; semantic heading/content/actions; non-interactive cards are not focusable |
| Badge / status | 12/16px mono, black text, 2px outline, 8px radius; visible word + optional 12px icon; red/blue/white/deep-sand surfaces; never color-only meaning |
| Checkbox / radio / switch | Persistent label, actual checked/unchecked/mixed or on/off semantics, touch label target; focus ring; disabled explanation where material |
| Select / combobox | Label + 40/44px trigger; popup width at least trigger width; current option marked; arrows navigate, Enter selects, Escape dismisses; typing filters where relevant |
| Menu | Action verbs; keyboard navigation and Escape dismissal; return focus to trigger; destructive item named explicitly; do not use menu semantics for site links |
| Tabs | One selected tab and connected panel; arrow keys move, Home/End supported; automatic activation only for instant local panels, manual activation for expensive panels |
| Dialog | Max 560px desktop, mobile inset 16px; named heading, description, explicit cancel/confirm; focus trap, Escape where safe, restore focus; no nested modal stack |
| Alert / toast | Title + actionable sentence; inline errors remain near their cause; polite success announcements; urgent errors announced once; critical failures do not disappear on a timer |
| Table | Semantic headers/caption; 48px header; rows at least 56px or content-sized; 16px cell padding; numeric columns right-aligned; sort button announces direction |
| Table mobile | Convert task rows into labeled cards or provide a labeled horizontal scroll region; do not hide required identity/status/action columns |
| Pagination / filtering | Result count, selected filters, clear filters, empty results; preserve filters after opening/closing a record |
| Tooltip / popover | Supplementary information only; usable by keyboard; never the sole source of an essential label or error |
| Skeleton / progress | Match the coming content; expose loading once, not each skeleton to assistive technology; no endless fake percentage |
| Empty state | What is absent, why when known, one useful next action; distinguish “no records” from “no permission” and “failed to load” |
| Marquee | Decorative/trend content only; duplicate tracks hidden from screen readers; pause control for persistent movement and static reduced-motion fallback |

### Controlled Tabs and modal Sheet/Drawer

`Tabs` retains uncontrolled `defaultValue` and adds controlled `value` / `onValueChange`, an accessible `label`, optional `className`, and per-tab `disabled`. An external control can update the selected panel without replacing tabs with Buttons. Do not switch between controlled and uncontrolled modes during a component's lifetime. Base UI intentionally keeps disabled tabs arrow-focusable for discoverability, but click/Space cannot activate them; retain this primitive behavior rather than writing a competing keyboard handler.

```tsx
const [tab, setTab] = useState("overview");
<Tabs value={tab} onValueChange={setTab} label="Dashboard preview" tabs={[
  { value: "overview", label: "Overview", content: <Overview /> },
  { value: "orders", label: "Orders", content: <Orders /> },
]} />
```

`Sheet` uses Base UI Dialog semantics with `side="left" | "right" | "bottom"` (right by default). `Drawer` has the same API and defaults to bottom. Dialog and panel close controls are always at least 44px tall; icon closes are 44px square, including portal-rendered controls outside the gallery root. Both accept `title`, `description`, `children`, optional `footer`, a `triggerLabel` or custom `trigger`, and controlled `open/onOpenChange` or uncontrolled `defaultOpen`. They provide a visible Close panel control, focus trap, background scroll lock, Escape/backdrop dismissal, focus restoration and reduced-motion fallback. These are modal panels, not swipe-to-dismiss gesture components.

```tsx
const [menuOpen, setMenuOpen] = useState(false);
<Sheet side="left" title="Navigation" description="Your workspace"
  triggerLabel="Open menu" open={menuOpen} onOpenChange={setMenuOpen}>
  <a href="/dashboard" onClick={() => setMenuOpen(false)}>Overview</a>
</Sheet>
<Drawer triggerLabel="Order actions" title="Order actions" description="Review before changing an order">
  <OrderActions />
</Drawer>
```

### Shared motion

Use CSS for enter-only content fades and Base UI overlays; use Motion for React for state-driven tab panels and keyed lists. No GSAP dependency. Timing is 120ms for controls/panels within tabs, 160ms for surfaces/drawers/backdrops, and 180ms for list changes, with ease-out and no bounce. Totals, selected tabs, status and navigation update immediately, never after an animation callback.

- `MotionSurface` from `shared-kit/motion-surface` is a server-compatible, enter-only 160ms fade. Use on newly mounted page content, not a keyed whole-app shell; it does not delay navigation, implement cross-route exits, or reset form state. It needs no Motion JavaScript.
- `Tabs` owns a small `LazyMotion` boundary and retains Base UI's keyboard, focus, selected-state and panel mounting behavior. No exit wait, fixed panel height or hidden inactive focus targets is added.
- `MotionList` from `shared-kit/motion` accepts `label`, stable `{ id, content }[]` items and optional list/item classes. It renders a semantic `ul`/`li` list with restrained entry/exit and position-only layout changes; do not put it inside another `ul`. Only list consumers asynchronously load layout features. Do not generate IDs while rendering or key by array index.
- Removed rows are immediately inert and hidden from assistive technology during visual exit. When removing the focused row, move focus to a surviving action or heading **before** changing data. Keep live counts, totals and status announcements outside the animated list. Never animate live regions, reorder a queue on status change, or wait to apply a status update.
- `Sheet`/`Drawer` keep Base UI's own 160ms slide and closing lifecycle. Backdrops and dialogs fade; no second animation library owns portal mounting or focus restoration.
- `MotionConfig reducedMotion="user"` is the library boundary. A shared policy also disables travel, layout and fades when the preference is reduced or not yet known, or features are not ready. CSS independently disables enter, overlay and looping animations under `prefers-reduced-motion: reduce`, including portal content outside `.uc-kit`.
- Content is server-rendered and visible before optional feature bundles load. A failed optional bundle leaves static controls and content usable; it never holds navigation or an operation pending. The boundary's feature mode is fixed for its lifetime; create a distinct boundary for a different mode.

The gallery includes item-list and pickup-status specimens in both apps. They are component demonstrations, not public consumer-ordering functionality. Cart and pickup flows remain labeled in-memory prototypes in the map app only.

## 4. Product building blocks

These are compositions of the shared primitives, exported from `src/components/shared-kit/controls.tsx`. They are not backend feature implementations. Copy and sample amounts in any future specimens must be labeled fictional/demo data.

| Family | Content and states | Reuse |
| --- | --- | --- |
| Navigation item | Icon + visible label + optional count; rest/hover/current/focus; current indicator not color-only | App sidebar, settings subnav, responsive drawer |
| Metric card | Plain-language label, value/unit, comparison period, data timestamp; loaded/loading/unavailable; “Not enough data” ≠ 0 | Overview, reports, inventory counts |
| Agent composer | Persistent prompt label, textarea, send/stop, permission/scope hint; ready/submitting/disabled/error | Owner agent screen and same conversation history |
| Agent answer | Summary, findings, supporting evidence links, freshness/time period, caveats, related next action; streaming/complete/partial/error | Chat thread, owner overview summary |
| Tool-call trail | Expandable activity group attached to **each answer**, operation label, target/source, status, timestamp/duration, safe result summary; queued/running/succeeded/failed/canceled | Read orders/data, forecast runs, external tool activity |
| Approval card | Exact proposed change and affected records, consequence, confirm/cancel, processing/result; use only where an actual write action requires approval | Consequential agent operations if exposed later |
| Role badge / access notice | Owner/Manager/Staff; explanation + safe destination for forbidden deep links; real role cannot be changed by a demo switcher | Account header, team settings, permission states |
| Order row / pickup card | Order ID, minimal customer identification, items, pickup time, age, readable status, valid next action; pending/saving/error | Manager orders, owner orders, staff pickup |
| Settings section | Heading, explanatory copy, labeled fields, per-section save/cancel, dirty/saving/saved/error; avoid one giant form | Shop profile, hours, notifications, team, payments, security, export |
| Financial chart/table | Period and timezone, clear units, legend, data table alternative, freshness and empty/error states | Owner-only reporting; flat bars/lines, black outlines, no gradients |

### Agent-specific rules

Show the **operational audit trail**, not hidden chain-of-thought. For example: “Read completed orders · last 30 days · 246 records,” “Ran flavor forecast · next 7 days,” and “Forecast unavailable · source timed out.” Link to authorized records where useful; redact secrets, raw credentials and private payloads. Never invent a successful tool call or confidence score. Distinguish observed sales from a forecast and disclose its time window/data limitations. A failed subtask may yield a partial answer with that failure clearly identified.

Texted owner questions appear in the same conversation, with source label “Text message,” time and delivery state; do not create an unrelated second agent history. A stop action stops/requests cancellation, not “undo” of an already-completed write. Keep failed text in the composer for retry. Avoid announcing every streamed token; announce the completed answer/status.

Default agent UI is owner-only because the approved agent ticket describes the owner’s screen. Do not infer manager/staff tool permissions from component availability. No payment, member/role, or data-export operation is granted just because an agent can render an approval card.

## 5. Role-aware use of the kit

Source: [roles](https://linear.app/tidewater-labs/issue/TID-60), [role views](https://linear.app/tidewater-labs/issue/TID-63), and [owner-only money screens](https://linear.app/tidewater-labs/issue/TID-62). Enforce access in Supabase RLS and server/API authorization. UI visibility is only the representation of permission, not enforcement. Scope every role to the active shop.

| Surface or action | Owner | Manager | Staff |
| --- | --- | --- | --- |
| Login destination | Owner overview | Operations overview | Pickup queue |
| Orders and status transitions | Yes | Yes | Pickup queue/status only |
| Menu and availability | Yes | Yes | No |
| Inventory and reorder needs | Yes | Yes | No |
| Operational reports | Yes | Yes | No |
| Financial reporting: aggregate sales, AOV, recipe cost/margin, cash-flow, payouts | Yes | No | No |
| Team, invites, role changes | Yes | No | No |
| Shop profile/hours, payouts and admin configuration | Yes | No by default | No |
| Agent conversation/tool trail | Yes | No by default | No |
| Personal security/sign out | Own account | Own account | Own account |

Design default for the two reports tickets: manager “reports” means non-financial operational counts, fulfilment and item-volume trends; owner money screens stay owner-only. This does not prevent managers from seeing order details/menu prices necessary for their authorized tasks. Do not accidentally expose owner aggregates/costs/payouts in manager cards, exports, tool results, navigation previews or shared cached responses. Backend should confirm the same permission split when implementing the role contract.

Unauthorized sections are absent from normal navigation. An authorized action that is temporarily unavailable remains visible with a reason. A forbidden direct URL produces an access notice and safe route, not private content behind a disabled overlay. Role change/revocation refreshes the visible shell; it must not leave stale sensitive data on screen. A role switcher in a demo is labeled “Preview role” and is never an actual access-control mechanism.

## 6. Responsive and content rules

| Layout | Contract |
| --- | --- |
| Website desktop | 1440px reference, content max 1280px, 64px side space where available, 24px column gap; hero display falls back before clipping |
| Website mobile | 390px reference and verify down to 320px; 20px side padding at 390px, 16px at 320px; single column, 44px CTA targets |
| App desktop | 1440px reference, 224px labeled sidebar, 72px header, 32px content padding, 24px grid gap; content owns vertical scrolling predictably |
| App tablet | From 768px: 72px icon rail with accessible labels/tooltips, or openable labeled navigation; main content reflows before tables overflow |
| App mobile | Below 768px: 64px header with labeled menu button; 20px side padding; navigation drawer; 44px targets; no cramped desktop sidebar |
| Staff/counter | Pickup tasks first, large order identity and clear next action; usable on touch at counter widths; no owner/finance navigation |
| Forms | Single column on mobile; max 640px reading width; section actions reachable without horizontal scrolling |

Always show the shop identity and current role in authenticated context. Do not invent a multi-shop workflow where none exists. Handle long item names, doubled text length, large prices, zero/empty data, loading and API failures. Do not use a hardcoded date/time or amount as though it came from the shop. Monetary values carry currency; comparisons state period. Distinguish gross sales, refunds, net sales, costs, margin and payouts rather than calling each “revenue.”

## 7. Shared source and implementation

### Confirmed local anchors

| Asset | Existing node / identity |
| --- | --- |
| Screens page | `0:1` |
| Foundations page / frame | `10:4` / `11:166` |
| Components page | `10:5` |
| Button component set | `11:35` (16 style/size variants) |
| Badge / Price / Separator | `11:41` / `11:42` / `11:48` |
| Card / Input / Accordion Item | `11:70` / `11:80` / `11:96` |
| Table Cell / Row / Table | `11:103` / `11:126` / `11:127` |
| Primitives / Color / Layout / Typography collections | `10:65` / `10:74` / `10:113` / `10:140` collection suffixes |

These anchors were inspected, not created in this task. Recheck actual nodes/types before mutation. There are only three pages on the current Starter plan: extend the existing pages rather than require an extra page. No new variables or styles from failed attempts are confirmed persisted.

### Code-first source contract

- Import product patterns from `@/components/shared-kit/controls` and the existing core controls from `@/components/ui/*`. The gallery uses those same components, not parallel mock shapes.
- Shared files, fonts/tokens, UI primitives, fixtures, the gallery and this contract match in both apps. The manifest records their SHA-256 hashes. `pnpm check:kit` verifies local content; `pnpm check:kit --peer ../uncharted-site` (from map) also verifies the peer checkout. The inverse works from site.
- Edit the same source in both repos, then regenerate the manifest intentionally with `node scripts/check-shared-kit.mjs --write`; copy the manifest and run the peer check. Do not regenerate a hash just to hide a mismatch.
- Keep only these two repos; no new package or service dependency is introduced. App-specific screen prototypes live only in map and do not enter the shared manifest.
- Base UI supplies dialog, menu, popover, tooltip, accordion and tab behavior; native select, radio, checkbox and progress preserve browser accessibility. Every interactive specimen is isolated from production data.
- The gallery is public and explicitly fictional, even when map authentication is configured. Only the isolated `/design-system` namespace is public; no existing dashboard/API route is made public. Its metadata is noindex/nofollow.
- The website hides its marketing header/footer only in this isolated gallery so both apps render the exact same library chrome.
- Root `design.md` and downloadable `public/design-system/design.md` are identical and verified. `docs/design-system.md` points here for existing AGENTS.md references.
- Figma's existing anchors above remain reference only. No Figma calls or writes are part of this workflow. The old Starter quota restriction is not a blocker to code-first delivery.
- Branch pushes publish previews. Ask PM before opening any PR; never merge or push to main.

## 8. Subsequent full-screen acceptance map

The live kit is handed to PM before screen implementation. The following screen designs reuse this kit and remain explicitly labeled prototypes until their backend work is implemented and approved.

| Screen group | Required coverage | Basis |
| --- | --- | --- |
| Website | Home, Platform, Pricing; shared nav/footer/CTA; desktop and mobile; CTA labels “Sign up”, “Log in”, demo link | Existing site scope and Ayush’s request |
| Shop / cart / checkout | Fictional shop menu, item selection, editable cart, pickup/contact details, checkout review, simulated confirmation; no payment data entry, Stripe charge or real order | PM’s code-first scope clarification |
| Authentication | Login, sign up, magic-link sent/expired/error, email/phone verification and 2FA challenge/recovery, loading/error | PM’s auth scope, pilot goals |
| Onboarding | Create/select shop identity, website/menu import progress/preview/failure/manual fallback, review and save; no false completed import | Existing app onboarding and pilot goals |
| Owner overview | Shop snapshot, sales/orders, top items, insights and agent entry; freshness/loading/empty/error | Existing dashboard and owner view |
| Manager overview | Operations, orders, menu/inventory shortcuts and non-financial reports; no team/payouts/owner money screens | TID-60, TID-63 |
| Staff view | Pickup queue, order detail/status, pending/saving/error, access notice for forbidden routes | TID-60, TID-63; PM pickup scope |
| Orders / menu / inventory / insights | Queue/detail/status transitions; availability; low stock/reorder; best-seller/flavor insights; responsive empty/error states | Existing dashboard scope, PM order scope |
| Agent | Conversation, answer findings, evidence, expandable per-answer tool-call trail, running/partial/failed/canceled; text-message source in same thread | TID-61 |
| Shop admin | Team/invites/roles, shop profile/hours, payments/payouts, connected phone/2FA, notifications, export, validation and save states | TID-64 |
| Owner financial reports | Sales day/week/item; average order; best sellers; recipe ingredient cost and margin per item; Stripe payout list/detail/status; order-derived cash-flow with source limitations | TID-62 |
| Access and account | Role-specific login destination, allowed nav/actions, forbidden URL, revocation/expired session, personal security/sign out | TID-60, TID-63 |

**Financial boundary:** Plaid bank feeds remain after the pilot (TID-59). Do not design a connected bank balance as live pilot data. An order-derived cash-flow estimate must say what it includes and excludes; it is not a bank statement or guaranteed available balance. Missing recipes/costs produce “Add recipe costs,” not a fabricated zero cost or 100% margin.

## 9. Definition of done and handoff

The **kit** is done only when the real component page is published on the branch previews, states/type/spacing are inspectable, validation passes, and PM receives the preview link before screen work.

The **screen set** is done only when each coverage row above is visibly designed using this kit, with role/state/responsive behavior and demo boundaries. No design claims that production backend behavior already exists.

Delivery checks: no duplicate design system; shared token/type values agree; working long-label instances; target/contrast/focus checks; meaningful empty/error/loading states; per-answer operational evidence; manager/staff cannot see owner money/team; financial source/period/currency clear; no unsupported bank integration; public site remains owner-focused.

### Verified source set

- Figma file and existing local assets linked above; read-only discovery before quota exhaustion.
- Both repositories’ `AGENTS.md`, `src/app/globals.css`, and shared Button/Card/Input/Badge/Table sources; site branch `origin/feature/nb-core-components` Input also checked.
- [Agent UI](https://linear.app/tidewater-labs/issue/TID-61), [shop settings](https://linear.app/tidewater-labs/issue/TID-64), [roles](https://linear.app/tidewater-labs/issue/TID-60), [role views](https://linear.app/tidewater-labs/issue/TID-63), [owner financial reports](https://linear.app/tidewater-labs/issue/TID-62).
- Ayush’s three reference URLs and full-product scope; PM’s kit-before-frames sequence and instruction to prepare this offline contract while awaiting delivery direction.
