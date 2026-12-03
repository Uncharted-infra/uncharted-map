import assert from "node:assert/strict";
import { test } from "node:test";
import { AuthSessionMissingError, createClient, type User } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { harnessAskPath, harnessErrorStatus, harnessResponseSchema, type HarnessErrorCode } from "./contract";
import { createAskHandler } from "./handle-ask";

const id = (tail: number) => `56c2b8a8-065a-4c75-8c2a-${String(tail).padStart(12, "0")}`;
const ownerId = id(1);
const shopId = id(2);
const pecanId = id(3);
const peachId = id(4);
const question = "What will be most popular this month?";
const forecastUrl = "https://api.weather.gov/gridpoints/OKX/33,36/forecast";
const time = "2026-07-01T00:00:00.000Z";
const menu = [{ id: pecanId, name: "Brown Butter Pecan" }, { id: peachId, name: "Peach Cobbler" }];
const lines = [
  ...[3, 4, 5, 6, 7].map((qty, index) => ({
    order_id: id(index + 10), item_id: pecanId, qty,
    orders: { placed_at: `2026-06-0${index + 3}T16:00:00Z` },
  })),
  { order_id: id(10), item_id: peachId, qty: 12, orders: { placed_at: "2026-06-03T16:00:00Z" } },
  { order_id: id(20), item_id: id(99), qty: 99, orders: { placed_at: "2026-06-08T16:00:00Z" } },
];

function setup({
  signedIn = true, aal2 = true, availableMenu = menu, orderLines = lines, weather = true,
  modelStatus = 200, sentences, menuItemId, reason = menuItemId === null ? "not_enough_data" : "available_menu",
}: {
  signedIn?: boolean; aal2?: boolean; availableMenu?: typeof menu; orderLines?: typeof lines;
  weather?: boolean; modelStatus?: number; sentences?: string[]; menuItemId?: string | null; reason?: string;
} = {}) {
  const requests: URL[] = [];
  const modelInputs: { question: string; analysis: unknown }[] = [];
  let currentTime = time;
  const client = createClient<Database>("https://pilot.invalid", "test-key", {
    auth: { autoRefreshToken: false, persistSession: false },
    global: {
      fetch: async (input) => {
        const url = new URL(String(input));
        requests.push(url);
        switch (url.pathname) {
          case "/rest/v1/shop_members":
            assert.equal(url.searchParams.get("profile_id"), `eq.${ownerId}`);
            assert.equal(url.searchParams.get("select"), "shop_id");
            return Response.json(url.searchParams.get("shop_id") === `eq.${shopId}` ? [{ shop_id: shopId }] : []);
          case "/rest/v1/menu_items":
            assert.equal(url.searchParams.get("shop_id"), `eq.${shopId}`);
            assert.equal(url.searchParams.get("available"), "eq.true");
            assert.equal(url.searchParams.get("select"), "id,name");
            return Response.json(availableMenu);
          case "/rest/v1/order_items":
            assert.equal(url.searchParams.get("shop_id"), `eq.${shopId}`);
            assert.equal(url.searchParams.get("orders.shop_id"), `eq.${shopId}`);
            assert.equal(url.searchParams.get("orders.status"), "eq.completed");
            assert.equal(url.searchParams.get("select"), "item_id,order_id,qty,orders!inner(placed_at)");
            assert.deepEqual(url.searchParams.getAll("orders.placed_at"), [
              `gte.${currentTime.replace("07-01", "06-01")}`, `lt.${currentTime}`,
            ]);
            return Response.json(orderLines);
          default:
            throw new Error("Unexpected Supabase request");
        }
      },
    },
  });
  const user: User = { id: ownerId, app_metadata: {}, user_metadata: {}, aud: "authenticated", created_at: time };
  client.auth.getUser = async () => signedIn
    ? { data: { user }, error: null }
    : { data: { user: null }, error: new AuthSessionMissingError() };
  client.auth.mfa.getAuthenticatorAssuranceLevel = async () => ({
    data: { currentLevel: aal2 ? "aal2" : "aal1", nextLevel: "aal2", currentAuthenticationMethods: [] },
    error: null,
  });

  const ask = createAskHandler({
    getClient: async () => client,
    getKey: () => "mock-gemini-key",
    now: () => new Date(currentTime),
    fetcher: async (input, init) => {
      const url = new URL(String(input));
      requests.push(url);
      if (url.href === "https://api.weather.gov/points/40.7128,-74.0060") {
        assert.ok(new Headers(init?.headers).get("User-Agent"));
        return weather ? Response.json({ properties: { forecast: forecastUrl } }) : new Response(null, { status: 503 });
      }
      if (url.href === forecastUrl) {
        return Response.json({ properties: { periods: [{
          name: "Today", startTime: "2026-06-30T16:00:00-04:00", isDaytime: true,
          temperature: 83, temperatureUnit: "F", shortForecast: "Sunny",
        }] } });
      }
      assert.equal(url.href, "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent");
      assert.equal(new Headers(init?.headers).get("x-goog-api-key"), "mock-gemini-key");
      const body = JSON.parse(String(init?.body));
      const reasonSchema = body.generationConfig.responseJsonSchema.properties.reason;
      if (reasonSchema && (reasonSchema.type !== "string" ||
        !reasonSchema.enum.every((value: unknown) => typeof value === "string"))) {
        return new Response(null, { status: 400 });
      }
      modelInputs.push(JSON.parse(body.contents[0].parts[0].text));
      const output = menuItemId === undefined
        ? { sentences: sentences ?? ["Brown Butter Pecan is projected to lead June with about 25 units."] }
        : { menuItemId, reason, sentences };
      return Response.json({
        candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(output) }] } }],
      }, { status: modelStatus });
    },
  });

  return {
    requests,
    modelInputs,
    setTime: (iso: string) => { currentTime = iso; },
    post: (fields: Record<string, unknown> = {}) => ask(new Request(`https://map.invalid${harnessAskPath}`, {
      method: "POST", body: JSON.stringify({ shopId, question, channel: "web", ...fields }),
    })),
  };
}

async function expectError(response: Response, code: HarnessErrorCode) {
  assert.equal(response.status, harnessErrorStatus[code]);
  const result = harnessResponseSchema.parse(await response.json());
  assert.equal(result.ok, false);
  assert.equal(result.code, code);
  assert.deepEqual(Object.keys(result).sort(), ["code", "message", "ok"]);
}

test("an owner gets a monthly chart and auditable forecast from pilot order-line quantities", async () => {
  const { post, modelInputs } = setup();
  const response = await post({ channel: "sms" });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  const result = harnessResponseSchema.parse(await response.json());
  assert.equal(result.ok, true);
  assert.equal(result.question, question);
  assert.equal(result.generatedAt, time);
  assert.equal(result.analysis.confidence, "medium");
  assert.match(result.analysis.chart!.title, /June 2026/);
  assert.deepEqual(result.analysis.chart!.points, [
    { label: "Brown Butter Pecan", value: 25 },
    { label: "Peach Cobbler", value: 12 },
  ]);
  assert.deepEqual(result.analysis.dataUsed[1].rows[0], {
    menuItemId: pecanId, item: "Brown Butter Pecan", unitsSold: 25, completedOrders: 5,
    startInclusive: "2026-06-01T00:00:00.000Z", endExclusive: time,
  });
  assert.deepEqual(modelInputs, [{ question, analysis: result.analysis }]);
  assert.equal(result.smsText, result.answer);
  assert.equal(result.shoppingList, null);
  assert.equal(result.analysisUrl, null);
});

test("thin history yields a low-confidence suggestion without projected units", async () => {
  const { post, modelInputs } = setup({ orderLines: lines.slice(0, 2), menuItemId: pecanId, reason: "recent_orders" });
  const response = await post();
  assert.equal(response.status, 200);
  const result = harnessResponseSchema.parse(await response.json());
  assert.equal(result.ok, true);
  assert.match(result.answer, /It has sold in recent completed orders/);
  assert.match(result.answer, /isn't enough shop history to estimate units/);
  assert.match(result.analysis.basis, /menu.*season.*weather/);
  assert.equal(result.analysis.confidence, "low");
  assert.equal(result.analysis.chart, null);
  assert.ok(result.analysis.dataUsed.every(({ rows }) => rows.every((row) => !("forecastUnits" in row))));
  assert.doesNotMatch(JSON.stringify(modelInputs), /"unitsSold"/);
  assert.equal(result.shoppingList, null);
  assert.equal(result.smsText, null);
  await expectError(await setup({ orderLines: [], menuItemId: pecanId, sentences: ["Make twenty scoops."] }).post(), "INTERNAL");
  await expectError(await setup({ orderLines: [], menuItemId: pecanId, reason: "recent_orders" }).post(), "INTERNAL");
});

test("thin history permits quantities in full menu names but not invented counts", async () => {
  const availableMenu = [
    { id: pecanId, name: "Double Chocolate Brownies" },
    { id: peachId, name: "Triple Berry (3-Pack)" },
    { id: id(76), name: "Half Dozen" },
    { id: id(77), name: "Brownies" },
  ];
  for (const item of availableMenu.slice(0, 3)) {
    const response = await setup({ availableMenu, orderLines: [], menuItemId: item.id }).post();
    assert.equal(response.status, 200);
    const result = harnessResponseSchema.parse(await response.json());
    assert.equal(result.ok, true);
    assert.equal(result.answer, "Consider featuring “" + item.name + "”. It's on your available menu. There isn't enough shop history to estimate units.");
  }

  for (const claim of [
    "Make twenty Double Chocolate Brownies.",
    "Make Double Chocolate Brownies and 30 Triple Berry (3-Pack) boxes.",
    "Make Double Chocolate Browniesworth of batter.",
    "Bake a half dozen brownies.",
  ]) {
    await expectError(await setup({
      availableMenu, orderLines: [], menuItemId: id(77), sentences: [claim],
    }).post(), "INTERNAL");
  }
  await expectError(await setup({ availableMenu, orderLines: [], menuItemId: id(99) }).post(), "INTERNAL");
  await expectError(await setup({ availableMenu, orderLines: [], menuItemId: null }).post(), "NOT_ENOUGH_DATA");
});

test("thin history rejects Gemini prose recommending a different item than the selected ID", async () => {
  await expectError(await setup({
    orderLines: [],
    menuItemId: pecanId,
    sentences: ["Try featuring Peach Cobbler on a sunny day."],
  }).post(), "INTERNAL");
});

test("Gemini can report thin-history insufficiency with a string reason enum", async () => {
  await expectError(await setup({ orderLines: [], menuItemId: null }).post(), "NOT_ENOUGH_DATA");
  await expectError(await setup({
    orderLines: [], menuItemId: pecanId, reason: "not_enough_data",
  }).post(), "INTERNAL");
});

test("missing inputs or an unsupported question return NOT_ENOUGH_DATA", async () => {
  const noMenu = setup({ availableMenu: [] });
  await expectError(await noMenu.post(), "NOT_ENOUGH_DATA");
  assert.ok(noMenu.requests.every((url) => url.hostname === "pilot.invalid"));
  await expectError(await setup({ orderLines: [], weather: false }).post(), "NOT_ENOUGH_DATA");
  await expectError(await setup({ sentences: [] }).post(), "NOT_ENOUGH_DATA");
});

test("auth, MFA and validation reject web and SMS traffic before any pilot data is read", async () => {
  for (const channel of ["web", "sms"]) {
    const signedOut = setup({ signedIn: false });
    await expectError(await signedOut.post({ channel }), "UNAUTHENTICATED");
    assert.deepEqual(signedOut.requests, []);
    const lowAssurance = setup({ aal2: false });
    await expectError(await lowAssurance.post({ channel }), "MFA_REQUIRED");
    assert.deepEqual(lowAssurance.requests, []);
  }
  const invalid = setup();
  for (const fields of [{ question: "" }, { question: "   " }, { question: "x".repeat(501) }, { channel: "email" }, { shopId: "" }]) {
    await expectError(await invalid.post(fields), "INVALID_QUESTION");
  }
  assert.deepEqual(invalid.requests, []);
  await expectError(await invalid.post({ shopId: "not-a-pilot-uuid" }), "FORBIDDEN_SHOP");
  await expectError(await invalid.post({ shopId: id(99) }), "FORBIDDEN_SHOP");
  assert.deepEqual(invalid.requests.map(({ pathname }) => pathname), ["/rest/v1/shop_members"]);
});

test("owner limit covers both channels and Gemini quota exhaustion is typed", async () => {
  const { post, requests, setTime } = setup({ availableMenu: [] });
  for (let i = 0; i < 5; i++) await expectError(await post(), "NOT_ENOUGH_DATA");
  const count = requests.length;
  const blocked = await post({ channel: "sms" });
  await expectError(blocked, "RATE_LIMITED");
  assert.equal(blocked.headers.get("Retry-After"), "60");
  assert.deepEqual(requests.slice(count).map(({ pathname }) => pathname), ["/rest/v1/shop_members"]);
  setTime("2026-07-01T00:01:00.000Z");
  await expectError(await post(), "NOT_ENOUGH_DATA");
  await expectError(await setup({ modelStatus: 429 }).post(), "RATE_LIMITED");
});
