import { getDashboardOrders, type DashboardOrder } from "./dashboard-orders";
import { getOverviewFixture } from "./dashboard-overview";
import { getInventoryDemo } from "./inventory-demo";

type DemoAsk = { shopId: string; question: string; channel: "web" | "sms" };
type Source = { source: string; rows: Record<string, string | number | boolean | null>[] };
type DemoAnswer = {
  ok: true;
  answerId: string;
  question: string;
  answer: string;
  analysis: { chart: null; dataUsed: Source[]; basis: string; confidence: "low" | "high" };
  shoppingList: null;
  smsText: string | null;
  analysisUrl: null;
  generatedAt: string;
};

type Operation = {
  id: string;
  label: string;
  detail: string;
  result: string;
  status: "queued" | "running" | "succeeded" | "failed" | "canceled";
};

type Draft = { title: string; detail: string };
type Status = "running" | "complete" | "partial" | "waiting" | "approved" | "denied" | "stopped";
export type AgentTurn = {
  id: string;
  request: DemoAsk;
  status: Status;
  operations: Operation[];
  reply: string;
  answer: DemoAnswer;
  draft?: Draft;
};
type Frame =
  | { type: "operation"; id: string; status: "running" | "succeeded" | "failed" }
  | { type: "text"; chunk: string }
  | { type: "finish"; status: "complete" | "partial" | "waiting" };
type Run = { turnId: string; frames: Frame[] };
type Thread = { turns: AgentTurn[]; run: Run | null; approvedDraft: Draft | null };
type Event =
  | { type: "ask"; request: DemoAsk; id: string; time: string; pickupOrders?: DashboardOrder[] }
  | { type: "tick" | "flush-text" | "stop" | "approve" | "deny"; id: string };

export const agentQuestionLimit = 500;
export const agentPrompts = {
  orders: "What’s ready for pickup?",
  forecast: "What should I bake more of next week?",
  draft: "Draft a pistachio paste reorder.",
};

function operation(id: string, label: string, detail: string, result: string): Operation {
  return { id, label, detail, result, status: "queued" };
}

function makeRun(request: DemoAsk, id: string, generatedAt: string, approvedDraft: Draft | null, pickupOrders = getDashboardOrders().orders) {
  const question = request.question.toLowerCase();
  const weekly = /\b(?:(?:last|previous|past|this) week|(?:last|past) (?:7|seven) days)\b/.test(question);
  const weeklyOrders = weekly && /\borders?\b/.test(question) && !/\b(pickups?|ready|queue|status)\b/.test(question);
  const forecast = /\b(weather|holidays?|forecast)\b/.test(question)
    || (/\bbake\b/.test(question) && !/\b(last|previous|past) week\b/.test(question));
  const bestSeller = /\b(what sold|best sellers?|top sellers?|(?:sell|sold) (?:best|(?:the )?most))\b/.test(question);
  const sales = /\b(sold|sales|revenue)\b/.test(question)
    || (weekly && (/\bdid\b.*\bsell\b/.test(question)
      || /\bhow much(?: money)? (?:did|have|has|was|were|we|i)\b.*\b(?:make|made)\b/.test(question)));
  let operations: Operation[] = [];
  let dataUsed: Source[] = [];
  let basis = "No shop records were opened.";
  let answer = "This sample log can check today’s pickup queue, estimate next week’s bake from sales, or draft a pistachio paste reorder.";
  let draft: Draft | undefined;
  let partial = false;

  if (forecast || bestSeller || sales || weeklyOrders) {
    const { stats, topItems: items } = getOverviewFixture();
    const best = items.reduce((leader, item) => item.units > leader.units ? item : leader);
    const bestResult = `${best.name} led with ${best.units} units sold.`;
    basis = "Last 7 days of sample item sales.";
    dataUsed = [{ source: "Sample item sales · last 7 days", rows: items }];
    operations = [operation("sales", "Read item sales", "Checking the last 7 days of sample sales.", `Read ${items.length} item totals. ${bestResult}`)];
    if (forecast) {
      partial = /\b(weather|holidays?)\b/.test(question);
      basis += " No seasonality or future pickup commitments included.";
      operations.push(operation("forecast", "Run bake forecast", "Using the last 7 days as a flat baseline.", partial ? "Weather and holiday data are not in this sample. No adjusted forecast was produced." : `Baseline for next week: ${best.units} units of ${best.name.toLowerCase()}. No production plan was changed.`));
      answer = partial
        ? `${best.name} led last week with ${best.units} sold. I can’t adjust the bake for weather or holidays from these records.`
        : `Start with ${best.units} ${best.name.toLowerCase()} cookies next week if demand stays flat. That’s what sold in the last 7 days, not a production target. Check pickup commitments before setting the bake.`;
    } else {
      const totals = stats.filter((stat) => stat.label === "Revenue this week" || stat.label === "Orders");
      const revenue = totals.find((stat) => stat.label === "Revenue this week");
      const orders = totals.find((stat) => stat.label === "Orders");
      answer = `In the last 7 days of sample sales, ${bestResult}`;
      if (!bestSeller && revenue && orders) {
        const summary = `The sample shows ${revenue.value} in sales across ${orders.value} orders over the last 7 days.`;
        answer = `${summary} ${bestResult}`;
        basis = "Last 7 days in the sample sales summary and item totals.";
        dataUsed.unshift({ source: "Sample sales summary · last 7 days", rows: totals });
        operations.unshift(operation("totals", "Read sales totals", "Checking the sample overview for sales and order totals.", summary));
      }
    }
  } else if (/\b(reorder|stock|inventory)\b/.test(question) && !/\bpistachio\b/.test(question)) {
    answer = "This sample log supports pistachio paste inventory and reorder drafts only. I haven’t checked another ingredient or prepared a draft. Ask about pistachio paste to try the sample.";
  } else if (/\bpistachio\b/.test(question)) {
    const item = getInventoryDemo().items[0];
    const quantity = `${item.perWeek} ${item.unit}`;
    const wantsDraft = /\b(draft|reorder)\b/.test(question);
    basis = "Sample ingredient count and average weekly usage.";
    dataUsed = [{ source: "Sample ingredient inventory", rows: [item] }];
    operations = [operation("stock", "Read ingredient counts", "Checking the pistachio paste stock card.", `Read ${item.onHand} ${item.unit} on hand and ${quantity} used per week.`)];
    answer = `There are ${item.onHand} ${item.unit} of pistachio paste left in the sample count, at ${quantity} of weekly use.`;
    if (wantsDraft && approvedDraft) {
      answer += " A reorder draft is already saved in this log. Nothing has been sent to a supplier.";
    } else if (wantsDraft) {
      draft = {
        title: `Save a ${quantity} pistachio paste reorder draft?`,
        detail: "Adds a draft to this demo log only. It does not place an order, contact a supplier, or change stock.",
      };
      operations.push(operation("draft", "Prepare a reorder draft", "Putting together the suggested quantity.", `Prepared ${quantity} for review. Nothing saved or sent.`));
      answer += " Review the draft before adding it to the log.";
    }
  } else if (/\b(pickups?|orders?|ready)\b/.test(question)) {
    const orders = pickupOrders;
    const ready = orders.filter((order) => order.status === "Ready");
    basis = "Orders marked Ready in the sample pickup queue.";
    dataUsed = [{ source: "Sample pickup queue", rows: orders }];
    operations = [operation("orders", "Read the pickup queue", "Looking for orders marked Ready.", `Read ${orders.length} order records. Ready: ${ready.map((order) => order.id).join(", ")}. No order status was changed.`)];
    answer = ready.length
      ? `${ready.length} ${ready.length === 1 ? "order is" : "orders are"} ready for pickup: ${ready.map((order) => `${order.id} for ${order.customer} at ${order.pickup}`).join(" and ")}.`
      : "No orders are ready for pickup in the current demo queue.";
  }

  const response: DemoAnswer = {
    ok: true, answerId: id, question: request.question, answer,
    analysis: { chart: null, dataUsed, basis, confidence: partial || operations.some((step) => step.id === "forecast") || !operations.length ? "low" : "high" },
    shoppingList: null, smsText: request.channel === "sms" ? answer.slice(0, 320) : null, analysisUrl: null, generatedAt,
  };
  const frames: Frame[] = operations.flatMap((step) => [
    { type: "operation", id: step.id, status: "running" },
    { type: "operation", id: step.id, status: step.id === "forecast" && partial ? "failed" : "succeeded" },
  ]);
  for (const chunk of answer.match(/(?:\S+\s*){1,3}/g) ?? []) frames.push({ type: "text", chunk });
  frames.push({ type: "finish", status: partial ? "partial" : draft ? "waiting" : "complete" });
  const turn: AgentTurn = { id, request, status: "running", operations, reply: "", answer: response, draft };
  return { turn, frames };
}

export function createAgentThread(shopId: string): Thread {
  const { turn } = makeRun({ shopId, question: agentPrompts.orders, channel: "sms" }, "sample-text-1", "2026-12-02T09:05:00-05:00", null);
  return {
    turns: [{ ...turn, status: "complete", operations: turn.operations.map((step) => ({ ...step, status: "succeeded" })), reply: turn.answer.answer }],
    run: null,
    approvedDraft: null,
  };
}

export function agentThreadReducer(thread: Thread, event: Event): Thread {
  const current = thread.turns.at(-1);
  if (event.type === "ask") {
    const question = event.request.question.trim();
    if (thread.run || current?.status === "waiting" || !question || question.length > agentQuestionLimit) return thread;
    const { turn, frames } = makeRun({ ...event.request, question }, event.id, event.time, thread.approvedDraft, event.pickupOrders);
    return { ...thread, turns: [...thread.turns, turn], run: { turnId: turn.id, frames } };
  }
  if (!current || current.id !== event.id) return thread;
  const update = (turn: AgentTurn, run: Run | null = null, approvedDraft = thread.approvedDraft): Thread => ({
    turns: [...thread.turns.slice(0, -1), turn], run, approvedDraft,
  });

  if ((event.type === "approve" || event.type === "deny") && current.status === "waiting" && current.draft) {
    const accepted = event.type === "approve";
    const step = operation("decision", "Save reorder draft", "Waiting on the shop owner.", accepted
      ? "Owner approved. Draft saved in this demo log only."
      : "Owner denied. No draft saved and no stock changed.");
    return update({
      ...current,
      status: accepted ? "approved" : "denied",
      operations: [...current.operations, { ...step, status: accepted ? "succeeded" : "canceled" }],
    }, null, accepted ? current.draft : thread.approvedDraft);
  }
  if (!thread.run || thread.run.turnId !== event.id) return thread;
  if (event.type === "stop") {
    return update({
      ...current,
      status: "stopped",
      operations: current.operations.map((step) => step.status === "running" || step.status === "queued" ? { ...step, status: "canceled" } : step),
    });
  }
  if (event.type === "flush-text") {
    let index = 0;
    let reply = current.reply;
    while (thread.run.frames[index]?.type === "text") {
      const frame = thread.run.frames[index];
      if (frame.type === "text") reply += frame.chunk;
      index++;
    }
    if (index === 0) return thread;
    return update({ ...current, reply }, { ...thread.run, frames: thread.run.frames.slice(index) });
  }
  if (event.type !== "tick") return thread;
  const [frame, ...frames] = thread.run.frames;
  const run = { ...thread.run, frames };
  if (frame.type === "operation") return update({
    ...current,
    operations: current.operations.map((step) => step.id === frame.id ? { ...step, status: frame.status } : step),
  }, run);
  if (frame.type === "text") return update({ ...current, reply: current.reply + frame.chunk }, run);
  return update({ ...current, status: frame.status });
}

export function agentFrameDelay(run: Run) {
  const next = run.frames[0];
  if (next.type === "operation") return next.status === "running" ? 160 : 650;
  return next.type === "text" ? 65 : 180;
}
