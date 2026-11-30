import { z } from "zod";

export const harnessAskPath = "/api/harness/ask";

const idSchema = z.string().min(1);
const timestampSchema = z.string().datetime({ offset: true });
const questionSchema = z.string().min(1).max(500).refine((question) => question.trim().length > 0);
const ingredientUnitSchema = z.enum(["g", "kg", "ml", "l", "each", "oz", "lb", "cup"]);

export const harnessAskSchema = z.object({
  shopId: idSchema,
  question: questionSchema,
  channel: z.enum(["web", "sms"]),
}).strict();

export const recipeLineSchema = z.object({
  ingredient: z.string().min(1),
  qty: z.number().finite().positive(),
  unit: ingredientUnitSchema,
});

export const recipeSchema = z.object({
  menuItemId: idSchema,
  yieldUnits: z.number().finite().positive(),
  lines: z.array(recipeLineSchema),
  status: z.enum(["draft", "confirmed"]),
  updatedAt: timestampSchema,
});

export const shoppingListSchema = z.object({
  forUnits: z.record(idSchema, z.number().finite().nonnegative()),
  lines: z.array(recipeLineSchema.extend({ menuItemIds: z.array(idSchema).min(1) })),
  missingRecipes: z.array(idSchema),
});

const chartPointSchema = z.object({
  label: z.string().min(1),
  value: z.number().finite(),
});

export const harnessAnswerSchema = z.object({
  ok: z.literal(true),
  answerId: idSchema,
  question: questionSchema,
  answer: z.string().min(1),
  analysis: z.object({
    chart: z.object({
      kind: z.enum(["bar", "line"]),
      title: z.string().min(1),
      xLabel: z.string().min(1),
      yLabel: z.string().min(1),
      points: z.array(chartPointSchema).min(1),
    }).nullable(),
    dataUsed: z.array(z.object({
      source: z.string().min(1),
      rows: z.array(z.record(z.union([z.string(), z.number().finite(), z.boolean(), z.null()]))),
    })),
    basis: z.string().min(1),
    confidence: z.enum(["low", "medium", "high"]),
  }),
  shoppingList: shoppingListSchema.nullable(),
  smsText: z.string().min(1).max(320).nullable(),
  analysisUrl: z.string().url().nullable(),
  generatedAt: timestampSchema,
});

export const harnessErrorCodeSchema = z.enum([
  "UNAUTHENTICATED",
  "MFA_REQUIRED",
  "FORBIDDEN_SHOP",
  "INVALID_QUESTION",
  "NOT_ENOUGH_DATA",
  "RATE_LIMITED",
  "INTERNAL",
]);

export const harnessErrorSchema = z.object({
  ok: z.literal(false),
  code: harnessErrorCodeSchema,
  message: z.string().min(1),
});

export const harnessResponseSchema = z.discriminatedUnion("ok", [harnessAnswerSchema, harnessErrorSchema]);

export type HarnessAsk = z.infer<typeof harnessAskSchema>;
export type HarnessAnswer = z.infer<typeof harnessAnswerSchema>;
export type RecipeLine = z.infer<typeof recipeLineSchema>;
export type Recipe = z.infer<typeof recipeSchema>;
export type ShoppingList = z.infer<typeof shoppingListSchema>;
export type HarnessErrorCode = z.infer<typeof harnessErrorCodeSchema>;
export type HarnessError = z.infer<typeof harnessErrorSchema>;
export type HarnessResponse = z.infer<typeof harnessResponseSchema>;

export const harnessErrorStatus = {
  UNAUTHENTICATED: 401,
  MFA_REQUIRED: 403,
  FORBIDDEN_SHOP: 403,
  INVALID_QUESTION: 400,
  NOT_ENOUGH_DATA: 422,
  RATE_LIMITED: 429,
  INTERNAL: 500,
} as const satisfies Record<HarnessErrorCode, number>;
