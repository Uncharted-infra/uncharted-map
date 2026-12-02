import assert from "node:assert/strict";
import { test } from "node:test";
import {
  harnessAnswerSchema,
  harnessAskSchema,
  harnessErrorCodeSchema,
  harnessErrorSchema,
  harnessErrorStatus,
  harnessResponseSchema,
  recipeLineSchema,
  recipeSchema,
  shoppingListSchema,
  type ShoppingList,
} from "./contract";
import { harnessErrors, harnessExamples, harnessRecipes } from "./fixtures";

test("each example round-trips through the request and response schemas", () => {
  for (const { ask, response } of Object.values(harnessExamples)) {
    assert.deepEqual(harnessAskSchema.parse(ask), ask);
    assert.deepEqual(harnessResponseSchema.parse(response), response);
    assert.equal(response.question, ask.question);
    if (ask.channel === "sms") {
      assert.ok(response.smsText);
      assert.ok(response.analysisUrl);
    } else {
      assert.equal(response.smsText, null);
    }
  }
  for (const recipe of harnessRecipes) {
    assert.deepEqual(recipeSchema.parse(recipe), recipe);
  }
});

test("errors have a fixture and HTTP status for every code", () => {
  assert.deepEqual(harnessErrorStatus, {
    UNAUTHENTICATED: 401,
    MFA_REQUIRED: 403,
    FORBIDDEN_SHOP: 403,
    INVALID_QUESTION: 400,
    NOT_ENOUGH_DATA: 422,
    RATE_LIMITED: 429,
    INTERNAL: 500,
  });
  for (const code of harnessErrorCodeSchema.options) {
    const fixture = harnessErrors[code];
    assert.deepEqual(harnessErrorSchema.parse(fixture), fixture);
    assert.deepEqual(harnessResponseSchema.parse(fixture), fixture);
    assert.equal(fixture.code, code);
    assert.ok(harnessErrorStatus[code] >= 400 && harnessErrorStatus[code] < 600);
  }
  assert.equal(harnessResponseSchema.safeParse({ ok: false, code: "UNKNOWN", message: "Error" }).success, false);
});

test("thin history shows the available shop inputs without estimating units", () => {
  const { response } = harnessExamples.thinHistoryBaker;
  assert.equal(response.analysis.confidence, "low");
  assert.equal(response.analysis.chart, null);
  assert.deepEqual(response.analysis.dataUsed.map(({ source }) => source), [
    "Whisk & Post · Menu",
    "Whisk & Post · Recent orders",
  ]);
  assert.equal(response.shoppingList, null);
});

test("asks reject invalid question lengths, blank questions and unsupported channels", () => {
  const { ask } = harnessExamples.iceCreamMonthly;
  for (const question of ["", "   ", "x".repeat(501)]) {
    assert.equal(harnessAskSchema.safeParse({ ...ask, question }).success, false);
  }
  for (const question of ["x", "x".repeat(500)]) {
    assert.equal(harnessAskSchema.safeParse({ ...ask, question }).success, true);
  }
  assert.equal(harnessAskSchema.safeParse({ ...ask, channel: "email" }).success, false);
});

test("answers support absent display data and reject SMS text longer than 320 characters", () => {
  const { response } = harnessExamples.sms;
  const withoutDisplayData = {
    ...response,
    analysis: { ...response.analysis, chart: null, dataUsed: [] },
    shoppingList: null,
    smsText: null,
    analysisUrl: null,
  };
  assert.deepEqual(harnessAnswerSchema.parse(withoutDisplayData), withoutDisplayData);
  assert.equal(harnessAnswerSchema.safeParse({ ...response, smsText: "x".repeat(320) }).success, true);
  assert.equal(harnessAnswerSchema.safeParse({ ...response, smsText: "x".repeat(321) }).success, false);
});

test("shopping list scales confirmed recipes, aggregates matching lines, and flags drafts", () => {
  const list = shoppingListSchema.parse(harnessExamples.iceCreamMonthly.response.shoppingList);
  const expectedLines = new Map<string, ShoppingList["lines"][number]>();
  const missingRecipes = [];
  for (const [menuItemId, units] of Object.entries(list.forUnits)) {
    const recipe = harnessRecipes.find((recipe) => recipe.menuItemId === menuItemId && recipe.status === "confirmed");
    if (!recipe) {
      missingRecipes.push(menuItemId);
      continue;
    }
    for (const { ingredient, qty, unit } of recipe.lines) {
      const key = `${ingredient}:${unit}`;
      const line = expectedLines.get(key) ?? { ingredient, qty: 0, unit, menuItemIds: [] };
      line.qty += qty * (units / recipe.yieldUnits);
      line.menuItemIds.push(menuItemId);
      expectedLines.set(key, line);
    }
  }
  assert.deepEqual(list.lines, [...expectedLines.values()]);
  assert.deepEqual(list.missingRecipes, missingRecipes);
  assert.ok(missingRecipes.length > 0);
});

test("recipe and shopping list schemas handle empty lists and reject invalid quantities", () => {
  const empty = { forUnits: {}, lines: [], missingRecipes: [] };
  assert.deepEqual(shoppingListSchema.parse(empty), empty);
  assert.equal(shoppingListSchema.safeParse({ ...empty, forUnits: { "mi-ps-1": -1 } }).success, false);
  const [recipe] = harnessRecipes;
  assert.equal(recipeSchema.safeParse({ ...recipe, yieldUnits: 0 }).success, false);
  assert.equal(recipeLineSchema.safeParse({ ...recipe.lines[0], unit: "pint" }).success, false);
});
