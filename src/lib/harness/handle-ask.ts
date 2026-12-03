import { hasPilotShopMembership, readPilotSales } from "@/lib/data/harness-pilot";
import { serverEnv } from "@/lib/env/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { harnessAnswerSchema, harnessAskSchema, harnessErrorStatus, type HarnessErrorCode } from "./contract";
import { analyzeSales, historyStart } from "./forecast";
import { writeAnswer } from "./gemini";
import { readNycWeather } from "./weather";

const messages: Record<HarnessErrorCode, string> = {
  UNAUTHENTICATED: "Sign in to ask about your shop.",
  MFA_REQUIRED: "Verify your second factor to continue.",
  FORBIDDEN_SHOP: "You don't have access to this shop.",
  INVALID_QUESTION: "Provide a shop, a question of 1–500 characters, and a web or SMS channel.",
  NOT_ENOUGH_DATA: "There isn't enough data to answer that question.",
  RATE_LIMITED: "You've asked too many questions. Try again shortly.",
  INTERNAL: "Couldn't answer your question right now.",
};

function reply(body: unknown, status = 200, headers?: HeadersInit) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

function error(code: HarnessErrorCode, headers?: Record<string, string>) {
  return reply({ ok: false, code, message: messages[code] }, harnessErrorStatus[code], headers);
}

async function getCookieClient() {
  return hasSupabaseEnv() ? createClient() : null;
}

const windowMs = 60_000;
const ownerLimit = 5;

export function createAskHandler({
  getClient = getCookieClient,
  getKey = () => serverEnv().GEMINI_API_KEY,
  now = () => new Date(),
  fetcher = (...args) => fetch(...args),
}: {
  getClient?: typeof getCookieClient;
  getKey?: () => string | undefined;
  now?: () => Date;
  fetcher?: typeof fetch;
} = {}) {
  const limits = new Map<string, { count: number; expires: number }>();
  let nextSweep = 0;

  function takeSlot(userId: string, time: number) {
    if (time >= nextSweep) {
      for (const [key, entry] of limits) if (entry.expires <= time) limits.delete(key);
      nextSweep = time + windowMs;
    }
    const entry = limits.get(userId);
    if (!entry || entry.expires <= time) {
      limits.set(userId, { count: 1, expires: time + windowMs });
    } else if (entry.count >= ownerLimit) {
      return Math.ceil((entry.expires - time) / 1000);
    } else {
      entry.count++;
    }
    return 0;
  }

  return async function ask(request: Request) {
    try {
      const client = await getClient();
      if (!client) return error("UNAUTHENTICATED");

      const { data: { user }, error: authError } = await client.auth.getUser();
      if (authError || !user) return error("UNAUTHENTICATED");
      const { data: assurance, error: assuranceError } =
        await client.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assuranceError || assurance?.currentLevel !== "aal2") return error("MFA_REQUIRED");

      const parsed = harnessAskSchema.safeParse(await request.json().catch(() => null));
      if (!parsed.success) return error("INVALID_QUESTION");
      const { question, shopId, channel } = parsed.data;
      if (!await hasPilotShopMembership(client, user.id, shopId)) return error("FORBIDDEN_SHOP");

      const time = now();
      const retryAfter = takeSlot(user.id, time.getTime());
      if (retryAfter) return error("RATE_LIMITED", { "Retry-After": String(retryAfter) });

      const start = historyStart(time);
      const sales = await readPilotSales(client, shopId, start, time);
      if (sales.menu.length === 0) return error("NOT_ENOUGH_DATA");

      const weather = await readNycWeather(fetcher);
      const analysis = analyzeSales(sales, start, time, weather);
      if (!analysis) return error("NOT_ENOUGH_DATA");

      const key = getKey();
      if (!key) return error("INTERNAL");
      const soldItems = new Set(sales.lines.map(({ item_id }) => item_id));
      const result = await writeAnswer(fetcher, key, question, analysis, sales.menu.map((item) => ({
        ...item, soldRecently: soldItems.has(item.id),
      })));
      if ("rateLimited" in result) return error("RATE_LIMITED");
      const { answer } = result;
      if (!answer) return error("NOT_ENOUGH_DATA");

      return reply(harnessAnswerSchema.parse({
        ok: true,
        answerId: crypto.randomUUID(),
        question,
        answer,
        analysis,
        shoppingList: null,
        smsText: channel === "sms" && answer.length <= 320 ? answer : null,
        analysisUrl: null,
        generatedAt: now().toISOString(),
      }));
    } catch {
      return error("INTERNAL");
    }
  };
}
