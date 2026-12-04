import {
  harnessAskPath, harnessAskSchema, harnessResponseSchema,
  type HarnessAnswer, type HarnessAsk, type HarnessErrorCode,
} from "../harness/contract";

export const agentQuestionLimit = 500;
export const agentPrompts = [
  { label: "Best sellers", question: "What sold best over the last 30 days?" },
  { label: "Monthly forecast", question: "What should I bake more of this calendar month?" },
  { label: "Weather outlook", question: "What does the available short-term weather outlook suggest for my shop?" },
];

type FailureCode = HarnessErrorCode | "NETWORK" | "INVALID_RESPONSE" | "TIMEOUT";
export type AgentFailure = { code: FailureCode; retryAt?: number };
export type AskResult = { ok: true; answer: HarnessAnswer } | { ok: false; error: AgentFailure };
export type AgentTurn = {
  id: string;
  request: HarnessAsk;
  status: "running" | "complete" | "failed" | "stopped";
  answer?: HarnessAnswer;
  error?: AgentFailure;
};
export type AgentThread = { turns: AgentTurn[] };
type Event =
  | { type: "ask"; id: string; request: HarnessAsk }
  | { type: "result"; id: string; result: AskResult }
  | { type: "stop"; id: string };

export const agentErrors: Record<FailureCode, { title: string; detail: string; retry: boolean }> = {
  UNAUTHENTICATED: { title: "Sign in to ask", detail: "Your shop answers need a signed-in account. No sample answer was substituted.", retry: false },
  MFA_REQUIRED: { title: "Two-factor verification required", detail: "Verify your second factor before asking about shop records.", retry: false },
  FORBIDDEN_SHOP: { title: "Shop access unavailable", detail: "This account cannot read this shop. Contact the shop owner to check your access.", retry: false },
  INVALID_QUESTION: { title: "Check your question", detail: "Use a question between 1 and 500 characters.", retry: false },
  NOT_ENOUGH_DATA: { title: "Not enough sales data yet", detail: "There aren't enough completed sales for this answer. Try again after more sales are recorded.", retry: false },
  RATE_LIMITED: { title: "A short pause", detail: "You've reached the question limit. Wait a moment before trying again.", retry: true },
  INTERNAL: { title: "Answers are unavailable right now", detail: "The answer service couldn't complete this request. Please try again later.", retry: true },
  NETWORK: { title: "Couldn't reach your shop", detail: "Check your connection and try again. Your question is still in this log.", retry: true },
  INVALID_RESPONSE: { title: "Couldn't read the answer", detail: "The service returned an unexpected response. Please try again.", retry: true },
  TIMEOUT: { title: "This is taking too long", detail: "We stopped waiting for this answer. You can try your question again.", retry: true },
};

export async function requestShopAnswer(
  request: HarnessAsk,
  { signal, fetcher = fetch, now = Date.now }: { signal: AbortSignal; fetcher?: typeof fetch; now?: () => number },
): Promise<AskResult> {
  const parsed = harnessAskSchema.safeParse(request);
  if (!parsed.success) return { ok: false, error: { code: "INVALID_QUESTION" } };
  try {
    const response = await fetcher(harnessAskPath, {
      method: "POST", credentials: "same-origin", cache: "no-store", signal,
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(parsed.data),
    });
    const body = harnessResponseSchema.safeParse(await response.json().catch(() => null));
    if (!body.success || (body.data.ok && !response.ok)) {
      return { ok: false, error: { code: "INVALID_RESPONSE" } };
    }
    if (body.data.ok) return { ok: true, answer: body.data };
    const retryAfter = response.headers.get("Retry-After");
    const seconds = retryAfter === null ? NaN : Number(retryAfter);
    const retryAt = body.data.code === "RATE_LIMITED"
      ? Number.isFinite(seconds) ? now() + Math.max(1, seconds) * 1000 : Math.max(now() + 1000, Date.parse(retryAfter ?? "") || now() + 60_000)
      : undefined;
    return { ok: false, error: { code: body.data.code, retryAt } };
  } catch (error) {
    if (signal.aborted) throw error;
    return { ok: false, error: { code: "NETWORK" } };
  }
}

export function createAgentThread(): AgentThread {
  return { turns: [] };
}

export function agentThreadReducer(thread: AgentThread, event: Event): AgentThread {
  const current = thread.turns.at(-1);
  if (event.type === "ask") {
    const request = harnessAskSchema.safeParse({ ...event.request, question: event.request.question.trim() });
    if (current?.status === "running" || !request.success) return thread;
    return { turns: [...thread.turns, { id: event.id, request: request.data, status: "running" }] };
  }
  if (!current || current.id !== event.id || current.status !== "running") return thread;
  const updated: AgentTurn = event.type === "stop" ? { ...current, status: "stopped" }
    : event.result.ok ? { ...current, status: "complete", answer: event.result.answer }
      : { ...current, status: "failed", error: event.result.error };
  return { turns: [...thread.turns.slice(0, -1), updated] };
}
