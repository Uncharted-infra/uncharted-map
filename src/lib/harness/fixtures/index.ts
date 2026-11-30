import type {
  HarnessAnswer,
  HarnessAsk,
  HarnessError,
  HarnessErrorCode,
  Recipe,
} from "../contract";

const generatedAt = "2026-06-01T12:00:00Z";

export const harnessRecipes: Recipe[] = [
  {
    menuItemId: "mi-ps-1",
    yieldUnits: 10,
    lines: [
      { ingredient: "Cream", qty: 500, unit: "ml" },
      { ingredient: "Pecans", qty: 150, unit: "g" },
    ],
    status: "confirmed",
    updatedAt: generatedAt,
  },
  {
    menuItemId: "mi-ps-2",
    yieldUnits: 10,
    lines: [
      { ingredient: "Cream", qty: 400, unit: "ml" },
      { ingredient: "Peaches", qty: 300, unit: "g" },
    ],
    status: "confirmed",
    updatedAt: generatedAt,
  },
  {
    menuItemId: "mi-ps-3",
    yieldUnits: 10,
    lines: [{ ingredient: "White miso", qty: 40, unit: "g" }],
    status: "draft",
    updatedAt: generatedAt,
  },
];

const monthlyAsk: HarnessAsk = {
  shopId: "shop-peach-state",
  question: "What will be most popular this month?",
  channel: "web",
};

const monthlyAnswer: HarnessAnswer = {
  ok: true,
  answerId: "fixture-peach-state-june",
  question: monthlyAsk.question,
  answer: "Brown Butter Pecan is on track to lead June with about 120 scoops, followed by Peach Cobbler at about 90. Use the shopping list as a starting point and review the draft for Miso Caramel before buying for it.",
  analysis: {
    chart: {
      kind: "bar",
      title: "June forecast",
      xLabel: "Flavor",
      yLabel: "Scoops",
      points: [
        { label: "Brown Butter Pecan", value: 120 },
        { label: "Peach Cobbler", value: 90 },
        { label: "Miso Caramel", value: 60 },
      ],
    },
    dataUsed: [{
      source: "Peach State Scoops · May shop sales",
      rows: [
        { menuItemId: "mi-ps-1", units: 109 },
        { menuItemId: "mi-ps-2", units: 82 },
        { menuItemId: "mi-ps-3", units: 55 },
      ],
    }],
    basis: "Based on the shop's own sales in May.",
    confidence: "medium",
  },
  shoppingList: {
    forUnits: { "mi-ps-1": 120, "mi-ps-2": 90, "mi-ps-3": 60 },
    lines: [
      { ingredient: "Cream", qty: 9600, unit: "ml", menuItemIds: ["mi-ps-1", "mi-ps-2"] },
      { ingredient: "Pecans", qty: 1800, unit: "g", menuItemIds: ["mi-ps-1"] },
      { ingredient: "Peaches", qty: 2700, unit: "g", menuItemIds: ["mi-ps-2"] },
    ],
    missingRecipes: ["mi-ps-3"],
  },
  smsText: null,
  analysisUrl: null,
  generatedAt,
};

const thinHistoryAsk: HarnessAsk = {
  shopId: "shop-whisk-and-post",
  question: "What flavor should I feature in my next Instagram preorder?",
  channel: "web",
};

export const harnessExamples = {
  iceCreamMonthly: { ask: monthlyAsk, response: monthlyAnswer },
  thinHistoryBaker: {
    ask: thinHistoryAsk,
    response: {
      ok: true,
      answerId: "fixture-whisk-and-post-preorder",
      question: thinHistoryAsk.question,
      answer: "Try a small pistachio cookie drop for your next preorder. Pistachio is trending across the network, but Whisk & Post has too little sales history for a reliable shop forecast.",
      analysis: {
        chart: {
          kind: "line",
          title: "Network interest in pistachio",
          xLabel: "Week of",
          yLabel: "Trend score",
          points: [
            { label: "May 11", value: 45 },
            { label: "May 18", value: 59 },
            { label: "May 25", value: 71 },
          ],
        },
        dataUsed: [{
          source: "Aggregated cookie flavor trends",
          rows: [
            { flavor: "Pistachio", weekOf: "2026-05-11", trendScore: 45 },
            { flavor: "Pistachio", weekOf: "2026-05-18", trendScore: 59 },
            { flavor: "Pistachio", weekOf: "2026-05-25", trendScore: 71 },
          ],
        }],
        basis: "Network trends only: not enough shop history to estimate units.",
        confidence: "low",
      },
      shoppingList: null,
      smsText: null,
      analysisUrl: null,
      generatedAt,
    },
  },
  sms: {
    ask: { ...monthlyAsk, channel: "sms" },
    response: {
      ...monthlyAnswer,
      answerId: "fixture-peach-state-june-sms",
      smsText: "Brown Butter Pecan looks like June's bestseller at about 120 scoops, followed by Peach Cobbler at about 90.",
      analysisUrl: "https://map.uncharted.example/dashboard/insights?answer=fixture-peach-state-june-sms",
    },
  },
} satisfies Record<string, { ask: HarnessAsk; response: HarnessAnswer }>;

export const harnessErrors = {
  UNAUTHENTICATED: { ok: false, code: "UNAUTHENTICATED", message: "Sign in to ask about your shop." },
  MFA_REQUIRED: { ok: false, code: "MFA_REQUIRED", message: "Verify your second factor to continue." },
  FORBIDDEN_SHOP: { ok: false, code: "FORBIDDEN_SHOP", message: "You don't have access to this shop." },
  INVALID_QUESTION: { ok: false, code: "INVALID_QUESTION", message: "Enter a question between 1 and 500 characters." },
  NOT_ENOUGH_DATA: { ok: false, code: "NOT_ENOUGH_DATA", message: "There isn't enough data to answer this question yet." },
  RATE_LIMITED: { ok: false, code: "RATE_LIMITED", message: "Too many questions. Try again in a moment." },
  INTERNAL: { ok: false, code: "INTERNAL", message: "We couldn't answer that. Try again." },
} satisfies { [Code in HarnessErrorCode]: HarnessError & { code: Code } };
