/** Structural projection of HARNESS.md, kept portable for the public kit mirror.
 * Map's contract test checks both directions against the live Zod-inferred types. */
export type AgentAnalysis = {
  basis: string;
  confidence: "low" | "medium" | "high";
  dataUsed: { source: string; rows: Record<string, string | number | boolean | null>[] }[];
  chart: {
    kind: "bar" | "line";
    title: string;
    xLabel: string;
    yLabel: string;
    points: { label: string; value: number }[];
  } | null;
};

export type AgentShoppingList = {
  forUnits: Record<string, number>;
  lines: { ingredient: string; qty: number; unit: "g" | "kg" | "ml" | "l" | "each" | "oz" | "lb" | "cup"; menuItemIds: string[] }[];
  missingRecipes: string[];
};

export type AgentResponse = {
  ok: true;
  answerId: string;
  question: string;
  answer: string;
  analysis: AgentAnalysis;
  shoppingList: AgentShoppingList | null;
  smsText: string | null;
  analysisUrl: string | null;
  generatedAt: string;
};

export type AskError = {
  ok: false;
  code: "UNAUTHENTICATED" | "MFA_REQUIRED" | "FORBIDDEN_SHOP" | "INVALID_QUESTION" | "NOT_ENOUGH_DATA" | "RATE_LIMITED" | "INTERNAL";
  message: string;
};

export type ToolCall = { id: string; label: string; detail: string; status: "queued" | "running" | "succeeded" | "failed" | "canceled"; duration?: string };
export type ChartRenderer = (chart: NonNullable<AgentAnalysis["chart"]>) => React.ReactNode;
