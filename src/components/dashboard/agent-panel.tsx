"use client";

import { createContext, useContext, useEffect, useReducer, useRef, useState, useSyncExternalStore, type Dispatch, type ReactNode } from "react";
import { ArrowUp, ChevronDown, ChevronUp, ListChecks } from "lucide-react";
import { createMotionPreferenceStore } from "@/lib/data/design-kit-motion.mjs";
import type { DashboardOrder } from "@/lib/data/dashboard-orders";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger, Alert, Button, Card, CardContent, CardHeader, StatusBadge, Textarea,
} from "@/components/shared-kit/controls";
import {
  agentFrameDelay, agentPrompts, agentQuestionLimit, agentThreadReducer, createAgentThread, type AgentTurn,
} from "@/lib/data/agent-demo";

const motionPreference = createMotionPreferenceStore(typeof window === "undefined" ? undefined : window.matchMedia?.bind(window));

const prompts = [
  { label: "Pickup queue", question: agentPrompts.orders },
  { label: "Bake forecast", question: agentPrompts.forecast },
  { label: "Draft reorder", question: agentPrompts.draft },
];

const outcomes: Partial<Record<AgentTurn["status"], string>> = {
  approved: "Approved · Draft saved in this log",
  denied: "Denied · Nothing changed",
  stopped: "Stopped · Nothing changed",
};

function OperationList({ operations, live }: { operations: AgentTurn["operations"]; live?: boolean }) {
  return (
    <ol aria-label={live ? "Live tool activity" : "Completed tool activity"} className="grid divide-y divide-border border-y border-border">
      {operations.map((step) => (
        <li key={step.id} className="grid gap-1 py-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-sm">{step.label}</strong>
            <StatusBadge tone={step.status === "running" ? "info" : step.status === "failed" ? "attention" : "muted"}>{step.status}</StatusBadge>
          </div>
          <p>{step.detail}</p>
        </li>
      ))}
    </ol>
  );
}

function Turn({ turn, onDecision }: { turn: AgentTurn; onDecision: (type: "approve" | "deny") => void }) {
  const running = turn.status === "running";
  const source = turn.request.channel === "sms" ? "Text message" : "Dashboard";
  const outcome = outcomes[turn.status];
  const operations = turn.operations.map((step) => ({
    ...step,
    detail: step.status === "succeeded" || step.status === "failed" || step.id === "decision"
      ? step.result
      : step.status === "canceled" ? "Stopped before this step finished. No changes made." : step.detail,
  }));
  return (
    <li className="grid gap-3">
      <Card size="sm" className="gap-2 bg-background py-3 shadow-none">
        <CardContent className="grid gap-1">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <p className="font-mono text-xs font-bold uppercase tracking-wider">Owner</p>
            <StatusBadge tone={source === "Text message" ? "info" : "neutral"}>{source}</StatusBadge>
          </div>
          <p className="text-sm font-semibold [overflow-wrap:anywhere]">{turn.request.question}</p>
        </CardContent>
      </Card>
      <div className="grid min-w-0 gap-2 px-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-xs font-bold uppercase tracking-wider">Uncharted</p>
          {running && <StatusBadge tone="info">{turn.reply ? "Writing reply" : "Working"}</StatusBadge>}
          {turn.status === "partial" && <StatusBadge tone="attention">Partial answer</StatusBadge>}
        </div>
        {running && operations.length > 0 && <OperationList operations={operations} live />}
        {turn.reply && <p className="text-sm leading-relaxed">{turn.reply}</p>}
        {outcome && (
          <Alert title={outcome} tone="neutral">
            {turn.status === "approved" ? "No order was placed and no supplier was contacted." : "Completed checks remain in the activity trail."}
          </Alert>
        )}
        {!running && operations.length > 0 && (
          <Accordion className="mt-2 border-t-2 border-border">
            <AccordionItem className="rounded-none border-0 shadow-none">
              <AccordionTrigger className="min-h-12 justify-start gap-3 border-0 bg-transparent px-0 py-2 text-sm font-bold text-foreground [&>svg]:ml-auto [&>svg]:size-4">
                Activity trail
                <span className="font-mono text-xs font-normal">{operations.length} {operations.length === 1 ? "operation" : "operations"}</span>
              </AccordionTrigger>
              <AccordionContent className="p-0"><OperationList operations={operations} /></AccordionContent>
            </AccordionItem>
          </Accordion>
        )}
      </div>
      {turn.status === "waiting" && turn.draft && (
        <Card size="sm" className="gap-3 bg-background">
          <CardHeader>
            <StatusBadge tone="attention">Needs your approval</StatusBadge>
            <h3 className="mt-1 font-display font-extrabold">{turn.draft.title}</h3>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            <p>{turn.draft.detail}</p>
            <div className="flex flex-wrap gap-3">
              <Button type="button" onClick={() => onDecision("approve")}>Approve draft</Button>
              <Button type="button" variant="neutral" onClick={() => onDecision("deny")}>Deny</Button>
            </div>
          </CardContent>
        </Card>
      )}
    </li>
  );
}

const AgentThreadContext = createContext<{
  shopId: string;
  pickupOrders: DashboardOrder[];
  thread: ReturnType<typeof createAgentThread>;
  dispatch: Dispatch<Parameters<typeof agentThreadReducer>[1]>;
  question: string;
  setQuestion: (question: string) => void;
} | null>(null);

export function AgentThreadProvider({ shopId, pickupOrders, children }: { shopId: string; pickupOrders: DashboardOrder[]; children: ReactNode }) {
  const reducedMotion = useSyncExternalStore(motionPreference.subscribe, motionPreference.getSnapshot, motionPreference.getServerSnapshot);
  const [thread, dispatch] = useReducer(agentThreadReducer, shopId, createAgentThread);
  const [question, setQuestion] = useState("");
  const run = thread.run;

  useEffect(() => {
    if (!run) return;
    const staticText = reducedMotion !== false && run.frames[0]?.type === "text";
    const timer = window.setTimeout(() => dispatch({ type: staticText ? "flush-text" : "tick", id: run.turnId }), staticText ? 0 : agentFrameDelay(run));
    return () => window.clearTimeout(timer);
  }, [run, reducedMotion]);

  return <AgentThreadContext.Provider value={{ shopId, pickupOrders, thread, dispatch, question, setQuestion }}>{children}</AgentThreadContext.Provider>;
}

export function AgentPanel({ presentation = "panel" }: { presentation?: "page" | "panel" }) {
  const context = useContext(AgentThreadContext);
  if (!context) throw new Error("Shop log requires the agent thread provider");
  const { shopId, pickupOrders, thread, dispatch, question, setQuestion } = context;
  const page = presentation === "page";
  const Container = page ? "section" : "aside";
  const [expanded, setExpanded] = useState(false);
  const log = useRef<HTMLOListElement>(null);
  const pinned = useRef(true);
  const current = thread.turns.at(-1);
  const running = current?.status === "running";
  const waiting = current?.status === "waiting";
  useEffect(() => {
    if (pinned.current && log.current) log.current.scrollTop = thread.turns.length === 1 ? 0 : log.current.scrollHeight;
  }, [thread.turns, expanded]);

  function ask(message: string) {
    const trimmed = message.trim();
    if (running || waiting || !trimmed || trimmed.length > agentQuestionLimit) return;
    pinned.current = true;
    dispatch({
      type: "ask", id: crypto.randomUUID(), time: new Date().toISOString(), pickupOrders,
      request: { shopId, question: trimmed, channel: "web" },
    });
    setQuestion("");
  }

  return (
    <Container aria-label="Shop assistant" className={page ? "mx-auto w-full min-w-0 max-w-5xl" : "fixed inset-x-2 bottom-2 z-20 min-w-0 xl:sticky xl:inset-x-auto xl:top-3 xl:bottom-auto xl:mr-3 xl:mt-3 xl:w-[25rem] xl:shrink-0 xl:self-start"}>
      <Card size="sm" className="gap-0 overflow-hidden bg-secondary-background py-0">
        {!page && <Button
          type="button" variant="noShadow" className="w-full justify-between rounded-none border-0 px-4 xl:hidden"
          aria-expanded={expanded} aria-controls="shop-log-panel" onClick={() => setExpanded(!expanded)}
        >
          <span className="flex items-center gap-2"><ListChecks aria-hidden="true" /> Shop log</span>
          {expanded ? <ChevronDown aria-hidden="true" /> : <ChevronUp aria-hidden="true" />}
        </Button>}
        <div id="shop-log-panel" className={page ? "flex min-h-0 flex-col" : `${expanded ? "flex" : "hidden"} max-h-[calc(82dvh-44px)] min-h-0 flex-col max-xl:[@media(max-height:640px)]:max-h-[calc(90dvh-44px)] max-xl:[@media(max-height:640px)]:overflow-y-auto xl:flex xl:max-h-[calc(100dvh-32px)] xl:overflow-y-auto`}>
          <header className="shrink-0 border-b-2 border-border bg-background px-4 py-3 max-xl:[@media(max-height:640px)]:px-3 max-xl:[@media(max-height:640px)]:py-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className={`${page ? "flex" : "hidden xl:flex"} items-center gap-2 font-display text-2xl font-extrabold`}>
                <ListChecks className="size-5" aria-hidden="true" /> {page ? "Your shop conversation" : "Shop log"}
              </h2>
              <StatusBadge tone="muted">Sample data</StatusBadge>
            </div>
            <p className={`mt-1 text-sm ${page ? "" : "max-xl:[@media(max-height:640px)]:sr-only"}`}>Questions from your dashboard and texts.</p>
          </header>

          <ol
            ref={log} aria-label="Conversation" tabIndex={0}
            onScroll={(event) => {
              const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
              pinned.current = scrollHeight - scrollTop - clientHeight < 24;
            }}
            className={`grid gap-5 overflow-y-auto overscroll-contain p-4 pb-5 focus-visible:outline-2 focus-visible:-outline-offset-2 ${page ? "min-h-56 max-h-[max(16rem,calc(100dvh-32rem))]" : "min-h-0 max-xl:[@media(max-height:640px)]:min-h-36 max-xl:[@media(max-height:640px)]:p-3 xl:min-h-56"}`}
          >
            {thread.turns.map((turn) => (
              <Turn key={turn.id} turn={turn} onDecision={(type) => {
                pinned.current = true;
                dispatch({ type, id: turn.id });
              }} />
            ))}
          </ol>
          <p className="sr-only" role="status">
            {running ? current.operations.find((step) => step.status === "running")?.label ?? "Working on your question"
              : waiting ? "Draft needs your approval"
                : current ? outcomes[current.status] ?? current.reply : ""}
          </p>

          <div className="grid shrink-0 gap-3 border-t-2 border-border bg-background p-4 max-xl:[@media(max-height:640px)]:gap-2 max-xl:[@media(max-height:640px)]:p-3">
            <div className="flex flex-wrap gap-2.5 max-xl:[@media(max-height:640px)]:gap-1.5" aria-label="Suggested questions">
              {prompts.map((prompt) => (
                <Button key={prompt.label} type="button" variant="neutral" size="xs" className="max-xl:[@media(max-height:640px)]:px-1 max-xl:[@media(max-height:640px)]:text-[11px]" disabled={running || waiting} onClick={() => ask(prompt.question)}>
                  {prompt.label}
                </Button>
              ))}
            </div>
            <form className="grid gap-2" onSubmit={(event) => { event.preventDefault(); ask(question); }}>
              <Textarea
                label="Ask about your shop" placeholder="What should I bake more of next week?"
                rows={1} maxLength={agentQuestionLimit} value={question} onChange={(event) => setQuestion(event.target.value)}
                readOnly={running || waiting} className="min-h-12! resize-none! max-xl:[@media(max-height:640px)]:placeholder:text-xs"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 max-xl:[@media(max-height:640px)]:flex-nowrap max-xl:[@media(max-height:640px)]:[&_button]:shrink-0">
                <p className="uc-help">{waiting ? "Review the draft to continue." : "Demo only · no live updates or texts sent."}</p>
                {running
                  ? <Button type="button" variant="neutral" size="sm" onClick={() => dispatch({ type: "stop", id: current.id })}>Stop</Button>
                  : <Button type="submit" size="sm" disabled={waiting || !question.trim()}><ArrowUp aria-hidden="true" /> Send</Button>}
              </div>
            </form>
          </div>
        </div>
      </Card>
    </Container>
  );
}
