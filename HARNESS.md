# Harness API contract

The Dashboard bot can build the owner ask panel and recipe editor against the fixtures now, without waiting for the forecast or live endpoints. The schemas and inferred TypeScript types in [`src/lib/harness/contract.ts`](src/lib/harness/contract.ts) define the JSON wire format.

## Ask

`POST /api/harness/ask` requires an owner session cookie, MFA at assurance level `aal2`, and access to the requested shop. This change defines the contract only; it does not implement the endpoint or authentication.

- `HarnessAsk`: `{ shopId, question, channel }`. Questions have 1–500 characters and cannot be blank; the channel is `web` or `sms`.
- `HarnessAnswer` (HTTP 200): `{ ok: true, answerId, question, answer, analysis, shoppingList, smsText, analysisUrl, generatedAt }`. `answer` is 1–3 plain-text sentences. Use the `ok` flag to narrow the response.
- `analysis` contains `basis` (display text explaining the inputs used and any limits), `confidence` (`low`/`medium`/`high`), `dataUsed` (each source and its display rows), and a nullable `chart`. A chart has a `bar` or `line` kind, title, axis labels and `points: { label, value }[]` for Recharts. Show the basis and confidence so an owner can distinguish a forecast from a suggestion based on limited history.
- `shoppingList` is `null` when no list is available. `smsText` is a separate SMS summary (up to 320 characters), or `null` when not provided. `analysisUrl` is an absolute link to the owner analysis when available, otherwise `null`. Timestamps are ISO 8601 with an offset.

## Forecast inputs and services

- Forecasts use only the shop's menu, recent orders, seasonality, and NYC weather from the National Weather Service API (`https://api.weather.gov`). When history is too thin to estimate units, show what the suggestion is based on without inventing a forecast or shopping list.
- The live harness will use a Flash-Lite model on the Gemini API free tier with a server-only `GEMINI_API_KEY`. Owner SMS will use the Twilio free trial (at most five verified numbers). Fixtures do not call either service.

## Recipes and shopping lists

- `Recipe`: `{ menuItemId, yieldUnits, lines, status, updatedAt }`. A `RecipeLine` is `{ ingredient, qty, unit }` where the unit is one of `g`, `kg`, `ml`, `l`, `each`, `oz`, `lb`, `cup`. Status is `draft` or `confirmed`.
- `ShoppingList`: `{ forUnits, lines, missingRecipes }`. `forUnits` maps menu item IDs to forecast quantities. Lines combine matching ingredients and units and include the contributing `menuItemIds`. `missingRecipes` contains menu item IDs not included in the calculation; the monthly example flags its draft recipe there.

## Errors

Errors return `{ ok: false, code, message }`. Branch on `code`, not the message.

| Code | HTTP status |
| --- | --- |
| `UNAUTHENTICATED` | 401 |
| `MFA_REQUIRED` | 403 |
| `FORBIDDEN_SHOP` | 403 |
| `INVALID_QUESTION` | 400 |
| `NOT_ENOUGH_DATA` | 422 |
| `RATE_LIMITED` | 429 |
| `INTERNAL` | 500 |

## Fixtures

Import from [`src/lib/harness/fixtures/index.ts`](src/lib/harness/fixtures/index.ts):

- `harnessExamples` pairs asks with answers for a monthly ice cream forecast based on the shop's own recent orders, a thin-history Instagram baker suggestion without unit estimates, and an SMS response.
- `harnessRecipes` contains confirmed and draft recipes for the monthly forecast.
- `harnessErrors` contains a response for each error code.

All fixture data is fictional, and the SMS analysis link is illustrative. Run `pnpm test` to validate the fixtures and the contract.
