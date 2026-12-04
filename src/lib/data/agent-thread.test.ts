import assert from "node:assert/strict";
import test from "node:test";
import { harnessAskPath, harnessErrorStatus } from "../harness/contract";
import { harnessErrors, harnessExamples } from "../harness/fixtures";
import { agentErrors, agentThreadReducer, createAgentThread, requestShopAnswer } from "./agent-thread";

const { ask: request, response: answer } = harnessExamples.iceCreamMonthly;
const signal = () => new AbortController().signal;
const fetchResponse = (body: unknown, status = 200, headers?: HeadersInit): typeof fetch => async () => Response.json(body, { status, headers });

test("sends the shop, exact question, and web channel to the same-origin API with cancellation", async () => {
  const controller = new AbortController();
  const result = await requestShopAnswer(request, {
    signal: controller.signal,
    fetcher: async (url, options) => {
      assert.equal(url, harnessAskPath);
      assert.equal(options?.method, "POST");
      assert.equal(options?.credentials, "same-origin");
      assert.equal(options?.cache, "no-store");
      assert.equal(options?.signal, controller.signal);
      assert.deepEqual(JSON.parse(String(options?.body)), request);
      assert.equal(new Headers(options?.headers).get("Content-Type"), "application/json");
      return Response.json(answer);
    },
  });
  assert.deepEqual(result, { ok: true, answer });
});

test("returns every real API error by code, never as an answer or an untrusted message", async () => {
  for (const error of Object.values(harnessErrors)) {
    const result = await requestShopAnswer(request, {
      signal: signal(), fetcher: fetchResponse({ ...error, message: "Private upstream details" }, harnessErrorStatus[error.code]), now: () => 1000,
    });
    assert.equal(result.ok, false);
    if (result.ok) continue;
    assert.equal(result.error.code, error.code);
    assert.ok(agentErrors[result.error.code].title);
    assert.equal(JSON.stringify(result).includes("Private upstream details"), false);
    if (error.code === "RATE_LIMITED") assert.equal(result.error.retryAt, 61000);
  }
});

test("honors Retry-After seconds and HTTP dates without retrying requests automatically", async () => {
  for (const [value, expected] of [["5", 6000], ["Thu, 01 Jan 1970 00:00:10 GMT", 10000], ["nonsense", 61000]] as const) {
    let calls = 0;
    const result = await requestShopAnswer(request, {
      signal: signal(), now: () => 1000,
      fetcher: async () => { calls++; return Response.json(harnessErrors.RATE_LIMITED, { status: 429, headers: { "Retry-After": value } }); },
    });
    assert.equal(calls, 1);
    assert.deepEqual(result, { ok: false, error: { code: "RATE_LIMITED", retryAt: expected } });
  }
});

test("rejects malformed responses and HTTP failures containing a success-shaped body", async () => {
  const responses = [
    fetchResponse({ ok: true, answer: "Unvalidated prose" }),
    fetchResponse({ ...answer, analysis: { ...answer.analysis, confidence: "certain" } }),
    fetchResponse(answer, 500),
    (async () => new Response("<html>Sign in</html>", { status: 401 })) as typeof fetch,
  ];
  for (const fetcher of responses) {
    assert.deepEqual(await requestShopAnswer(request, { signal: signal(), fetcher }), { ok: false, error: { code: "INVALID_RESPONSE" } });
  }
});

test("invalid questions never leave the browser and network failure never substitutes demo data", async () => {
  let calls = 0;
  const fetcher: typeof fetch = async () => { calls++; throw new Error("offline"); };
  for (const question of ["", "  ", "x".repeat(501)]) {
    assert.deepEqual(await requestShopAnswer({ ...request, question }, { signal: signal(), fetcher }), { ok: false, error: { code: "INVALID_QUESTION" } });
  }
  assert.equal(calls, 0);
  assert.deepEqual(await requestShopAnswer(request, { signal: signal(), fetcher }), { ok: false, error: { code: "NETWORK" } });
});

test("an aborted request stays canceled rather than reporting a connection error", async () => {
  const controller = new AbortController();
  const pending = requestShopAnswer(request, {
    signal: controller.signal,
    fetcher: async (_url, options) => new Promise((_resolve, reject) => options?.signal?.addEventListener("abort", () => reject(new DOMException("Canceled", "AbortError")), { once: true })),
  });
  controller.abort();
  await assert.rejects(pending, { name: "AbortError" });
});

test("the log starts empty, blocks overlapping requests, and uses only received answer evidence", () => {
  const initial = createAgentThread();
  assert.deepEqual(initial.turns, []);
  const running = agentThreadReducer(initial, { type: "ask", id: "one", request: { ...request, question: `  ${request.question}  ` } });
  assert.equal(running.turns[0].request.question, request.question);
  assert.equal(running.turns[0].answer, undefined);
  assert.equal(agentThreadReducer(running, { type: "ask", id: "two", request }), running);
  assert.equal(agentThreadReducer(running, { type: "result", id: "stale", result: { ok: true, answer } }), running);
  const complete = agentThreadReducer(running, { type: "result", id: "one", result: { ok: true, answer } });
  assert.equal(complete.turns[0].status, "complete");
  assert.deepEqual(complete.turns[0].answer, answer);
});

test("stopping or timing out ignores late success, including after another question starts", () => {
  const running = agentThreadReducer(createAgentThread(), { type: "ask", id: "one", request });
  const stopped = agentThreadReducer(running, { type: "stop", id: "one" });
  assert.equal(stopped.turns[0].status, "stopped");
  assert.equal(agentThreadReducer(stopped, { type: "result", id: "one", result: { ok: true, answer } }), stopped);
  const next = agentThreadReducer(stopped, { type: "ask", id: "two", request });
  assert.equal(agentThreadReducer(next, { type: "result", id: "one", result: { ok: true, answer } }), next);
  const timedOut = agentThreadReducer(next, { type: "result", id: "two", result: { ok: false, error: { code: "TIMEOUT" } } });
  assert.equal(agentThreadReducer(timedOut, { type: "result", id: "two", result: { ok: true, answer } }), timedOut);
  assert.equal(timedOut.turns[0].answer, undefined);
});
