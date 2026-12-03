import assert from "node:assert/strict";
import test from "node:test";
import { agentPrompts, agentThreadReducer, createAgentThread } from "./agent-demo";
import { getDashboardOrders } from "./dashboard-orders";

const shopId = "shop-demo";
const time = "2026-12-02T18:00:00.000Z";
type Thread = ReturnType<typeof createAgentThread>;

function ask(thread: Thread, question: string, id = "web-1") {
  return agentThreadReducer(thread, { type: "ask", id, time, request: { shopId, question, channel: "web" } });
}

function current(thread: Thread) {
  const turn = thread.turns.at(-1);
  assert.ok(turn);
  return turn;
}

test("pickup answers use current demo statuses while earlier answers keep their source snapshot", () => {
  const initial = createAgentThread(shopId);
  const pickupOrders = getDashboardOrders().orders.map(order => order.id === "#1042" ? { ...order, status: "Picked up" as const } : order);
  const updated = finish(agentThreadReducer(initial, {
    type: "ask", id: "after-pickup", time, pickupOrders,
    request: { shopId, question: agentPrompts.orders, channel: "web" },
  }));
  assert.match(current(updated).reply, /^1 order is ready for pickup: #1041 for Jordan/);
  assert.doesNotMatch(current(updated).reply, /Maya/);
  const rows = current(updated).answer.analysis.dataUsed[0].rows;
  assert.equal(rows.find(order => order.id === "#1042")?.status, "Picked up");
  assert.match(updated.turns[0].reply, /Maya/);

  const empty = finish(agentThreadReducer(updated, {
    type: "ask", id: "empty-queue", time,
    pickupOrders: pickupOrders.map(order => ({ ...order, status: "Picked up" })),
    request: { shopId, question: agentPrompts.orders, channel: "web" },
  }));
  assert.equal(current(empty).reply, "No orders are ready for pickup in the current demo queue.");
  assert.equal(getDashboardOrders().orders.find(order => order.id === "#1042")?.status, "Ready");
});

function advance(thread: Thread) {
  return agentThreadReducer(thread, { type: "tick", id: current(thread).id });
}

function finish(thread: Thread) {
  for (let count = 0; count < 100 && thread.run; count++) thread = advance(thread);
  assert.equal(thread.run, null);
  return thread;
}

test("streams a web answer into the same thread as a sample text question", () => {
  const initial = createAgentThread(shopId);
  const start = ask(initial, agentPrompts.forecast);
  let thread = start;
  assert.equal(current(thread).reply, "");
  for (let count = 0; count < 5; count++) thread = advance(thread);
  const firstChunk = current(thread).reply;
  assert.ok(firstChunk.length > 0 && firstChunk.length < current(thread).answer.answer.length);
  const secondChunk = current(advance(thread)).reply;
  assert.ok(secondChunk.startsWith(firstChunk) && secondChunk.length > firstChunk.length);
  const complete = finish(thread);
  assert.equal(complete.turns[0], initial.turns[0]);
  assert.equal(complete.turns[0].request.channel, "sms");
  assert.equal(current(complete).request.channel, "web");
  assert.equal(current(complete).reply, current(complete).answer.answer);
  assert.equal(current(complete).status, "complete");
});

test("shows each operation live and preserves a partial result when the forecast fails", () => {
  const statuses = (thread: Thread) => current(thread).operations.map((step) => step.status);
  let thread = ask(createAgentThread(shopId), "Can you forecast the bake with holiday demand?");
  for (const expected of [
    ["queued", "queued"], ["running", "queued"], ["succeeded", "queued"],
    ["succeeded", "running"], ["succeeded", "failed"],
  ]) {
    assert.deepEqual(statuses(thread), expected);
    thread = advance(thread);
  }
  const turn = current(finish(thread));
  assert.equal(turn.status, "partial");
  assert.match(turn.operations[1].result, /No adjusted forecast/);
  assert.deepEqual(turn.answer.analysis.dataUsed.map(({ source }) => source), ["Sample item sales · last 7 days"]);
});

test("answers historical sales questions first and never runs a forecast for them", () => {
  const summary = current(finish(ask(createAgentThread(shopId), "How were last week's sales?")));
  assert.match(summary.reply, /^The sample shows \$2,846 in sales across 214 orders over the last 7 days\./);
  assert.deepEqual(summary.operations.map((step) => step.id), ["totals", "sales"]);
  assert.equal(summary.answer.analysis.dataUsed[0].source, "Sample sales summary · last 7 days");

  const best = current(finish(ask(createAgentThread(shopId), "What sold best last week?")));
  assert.match(best.reply, /^In the last 7 days of sample sales, Brown butter chocolate chip led with 96 units sold\./);
  assert.deepEqual(best.operations.map((step) => step.id), ["sales"]);
});

test("recognizes common weekly sales questions phrased without the word sales", () => {
  for (const question of [
    "How much did we sell last week?",
    "How much did we sell this week?",
    "How much have we made this week?",
    "How much money did we make this week?",
    "How much did we make last week?",
    "What was our revenue this week?",
  ]) {
    const turn = current(finish(ask(createAgentThread(shopId), question)));
    assert.match(turn.reply, /^The sample shows \$2,846 in sales/, question);
    assert.deepEqual(turn.operations.map((step) => step.id), ["totals", "sales"], question);
  }
});

test("stopping keeps completed steps and cancels unfinished work", () => {
  let thread = ask(createAgentThread(shopId), agentPrompts.forecast);
  for (let count = 0; count < 3; count++) thread = advance(thread);
  const stopped = agentThreadReducer(thread, { type: "stop", id: current(thread).id });
  assert.equal(current(stopped).status, "stopped");
  assert.deepEqual(current(stopped).operations.map((step) => step.status), ["succeeded", "canceled"]);
  assert.equal(advance(stopped), stopped);
});

test("weekly order totals do not get confused with ready pickup counts", () => {
  for (const question of ["How many orders did we have this week?", "How many orders were there last week?", "Orders over the past 7 days?"]) {
    const turn = current(finish(ask(createAgentThread(shopId), question)));
    assert.match(turn.reply, /214 orders over the last 7 days/);
    assert.deepEqual(turn.operations.map(step => step.id), ["totals", "sales"]);
  }
  const pickups = current(finish(ask(createAgentThread(shopId), "Which orders are ready for pickup this week?")));
  assert.match(pickups.reply, /2 orders are ready for pickup/);
  assert.deepEqual(pickups.operations.map(step => step.id), ["orders"]);
});

test("unsupported inventory requests never substitute a pistachio draft", () => {
  for (const question of ["Draft a cake box reorder", "What stock of flour do I have?", "Draft a reorder"]) {
    const turn = current(finish(ask(createAgentThread(shopId), question)));
    assert.equal(turn.status, "complete");
    assert.equal(turn.draft, undefined);
    assert.deepEqual(turn.operations, []);
    assert.match(turn.reply, /pistachio paste inventory and reorder drafts only/);
  }
});

test("reduced-motion delivery reveals all reply text at once without skipping tool steps or approval", () => {
  let thread = ask(createAgentThread(shopId), agentPrompts.draft);
  assert.equal(agentThreadReducer(thread, { type: "flush-text", id: current(thread).id }), thread);
  while (thread.run?.frames[0]?.type === "operation") thread = advance(thread);
  assert.equal(current(thread).reply, "");
  const revealed = agentThreadReducer(thread, { type: "flush-text", id: current(thread).id });
  assert.equal(current(revealed).reply, current(revealed).answer.answer);
  assert.equal(current(revealed).operations.every(step => step.status === "succeeded"), true);
  const waiting = finish(revealed);
  assert.equal(current(waiting).status, "waiting");
  assert.equal(waiting.approvedDraft, null);
});

test("denying leaves nothing saved; approving a later draft saves once and records the change", () => {
  const running = ask(createAgentThread(shopId), agentPrompts.draft);
  assert.equal(agentThreadReducer(running, { type: "approve", id: "web-1" }), running);
  const waiting = finish(running);
  assert.equal(current(waiting).status, "waiting");
  assert.equal(waiting.approvedDraft, null);
  assert.equal(ask(waiting, agentPrompts.orders, "web-2"), waiting);
  const denied = agentThreadReducer(waiting, { type: "deny", id: "web-1" });
  assert.equal(denied.approvedDraft, null);
  assert.equal(current(denied).status, "denied");
  assert.match(current(denied).operations.at(-1)?.result ?? "", /No draft saved/);
  const retry = finish(ask(denied, agentPrompts.draft, "web-2"));
  assert.equal(agentThreadReducer(retry, { type: "approve", id: "web-1" }), retry);
  const approved = agentThreadReducer(retry, { type: "approve", id: "web-2" });
  assert.equal(current(approved).status, "approved");
  assert.deepEqual(approved.approvedDraft, current(approved).draft);
  assert.match(current(approved).operations.at(-1)?.result ?? "", /Draft saved in this demo log only/);
  assert.equal(agentThreadReducer(approved, { type: "deny", id: "web-2" }), approved);
  const duplicate = current(finish(ask(approved, agentPrompts.draft, "web-3")));
  assert.equal(duplicate.status, "complete");
  assert.match(duplicate.reply, /already saved/);
});
