"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { ArrowUp, ChevronDown, ChevronUp, ListChecks } from "lucide-react";
import { Alert, Button, Card, CardContent, EmptyState, StatusBadge, Textarea } from "@/components/shared-kit/controls";
import { AgentEvidence, AnswerChart } from "@/components/dashboard/agent-evidence";
import {
  agentErrors, agentPrompts, agentQuestionLimit, agentThreadReducer, createAgentThread, requestShopAnswer,
  type AgentThread, type AgentTurn,
} from "@/lib/data/agent-thread";

function Turn({ turn, onRetry, disabled }: { turn: AgentTurn; onRetry: () => void; disabled: boolean }) {
  const running = turn.status === "running";
  const failure = turn.error && agentErrors[turn.error.code];
  return (
    <li className="grid min-w-0 gap-3">
      <Card size="sm" className="gap-2 bg-background py-3 shadow-none">
        <CardContent className="grid gap-1">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <p className="font-mono text-xs font-bold uppercase tracking-wider">Owner</p>
            <StatusBadge tone="neutral">Dashboard</StatusBadge>
          </div>
          <p className="text-sm font-semibold [overflow-wrap:anywhere]">{turn.request.question}</p>
        </CardContent>
      </Card>
      <div className="grid min-w-0 gap-2 px-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-xs font-bold uppercase tracking-wider">Uncharted</p>
          <StatusBadge tone={running ? "info" : failure ? "attention" : "muted"}>
            {running ? "Working" : failure ? "Unavailable" : turn.status === "stopped" ? "Stopped" : "Answer received"}
          </StatusBadge>
        </div>
        {running && <div className="grid gap-1 border-y border-border py-3 text-sm" aria-busy="true"><strong>Request sent · waiting for your answer</strong><p>The service checks your shop access and available records before replying.</p></div>}
        {turn.answer && <>
          <p className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{turn.answer.answer}</p>
          <div className="grid gap-2 border-l-2 border-border pl-3">
            <p className="text-sm leading-relaxed [overflow-wrap:anywhere]">{turn.answer.analysis.basis}</p>
            <div><StatusBadge tone={turn.answer.analysis.confidence === "low" ? "attention" : "muted"}>{turn.answer.analysis.confidence} confidence</StatusBadge></div>
          </div>
          {turn.answer.analysis.chart && <AnswerChart chart={turn.answer.analysis.chart} />}
          <AgentEvidence answer={turn.answer} />
        </>}
        {failure && <Alert title={failure.title} tone="attention">
          <p>{failure.detail}</p>
          {turn.error?.code === "UNAUTHENTICATED" && <Link href="/login?next=%2Fdashboard" className="mt-2 inline-flex min-h-11 items-center font-bold underline">Sign in</Link>}
          {failure.retry && <Button type="button" variant="neutral" size="sm" className="mt-3" disabled={disabled} onClick={onRetry}>Try again</Button>}
        </Alert>}
        {turn.status === "stopped" && <Alert title="Stopped waiting" tone="neutral">The request was canceled in this browser. No answer was added and no shop records were changed.</Alert>}
      </div>
    </li>
  );
}

const AgentThreadContext = createContext<{
  thread: AgentThread;
  ask: (question: string) => boolean;
  stop: () => void;
  retrySeconds: number;
  question: string;
  setQuestion: (question: string) => void;
} | null>(null);

export function AgentThreadProvider({ shopId, children }: { shopId: string; children: ReactNode }) {
  const [thread, dispatch] = useReducer(agentThreadReducer, undefined, createAgentThread);
  const [question, setQuestion] = useState("");
  const active = useRef<{ id: string; controller: AbortController } | null>(null);
  const retryAt = useRef(0);
  const [retrySeconds, setRetrySeconds] = useState(0);

  useEffect(() => () => { active.current?.controller.abort(); active.current = null; }, []);
  useEffect(() => {
    if (!retrySeconds) return;
    const timer = window.setTimeout(() => setRetrySeconds(Math.max(0, Math.ceil((retryAt.current - Date.now()) / 1000))), 1000);
    return () => window.clearTimeout(timer);
  }, [retrySeconds]);

  function ask(message: string) {
    const question = message.trim();
    if (active.current || Date.now() < retryAt.current || !question || question.length > agentQuestionLimit) return false;
    const id = crypto.randomUUID();
    const controller = new AbortController();
    active.current = { id, controller };
    const request = { shopId, question, channel: "web" as const };
    dispatch({ type: "ask", id, request });
    const timeout = window.setTimeout(() => {
      if (active.current?.id !== id) return;
      active.current = null;
      controller.abort();
      dispatch({ type: "result", id, result: { ok: false, error: { code: "TIMEOUT" } } });
    }, 45_000);
    void requestShopAnswer(request, { signal: controller.signal }).then((result) => {
      if (active.current?.id !== id) return;
      if (!result.ok && result.error.retryAt) {
        retryAt.current = result.error.retryAt;
        setRetrySeconds(Math.max(0, Math.ceil((retryAt.current - Date.now()) / 1000)));
      }
      dispatch({ type: "result", id, result });
    }).catch(() => {
      if (active.current?.id === id) dispatch({ type: "result", id, result: { ok: false, error: { code: "NETWORK" } } });
    }).finally(() => {
      window.clearTimeout(timeout);
      if (active.current?.id === id) active.current = null;
    });
    return true;
  }

  function stop() {
    const request = active.current;
    if (!request) return;
    active.current = null;
    request.controller.abort();
    dispatch({ type: "stop", id: request.id });
  }

  return <AgentThreadContext.Provider value={{ thread, ask, stop, retrySeconds, question, setQuestion }}>{children}</AgentThreadContext.Provider>;
}

export function AgentPanel({ presentation = "panel" }: { presentation?: "page" | "panel" }) {
  const context = useContext(AgentThreadContext);
  if (!context) throw new Error("Shop log requires the agent thread provider");
  const { thread, ask: send, stop, retrySeconds, question, setQuestion } = context;
  const page = presentation === "page";
  const Container = page ? "section" : "aside";
  const [expanded, setExpanded] = useState(false);
  const log = useRef<HTMLOListElement>(null);
  const pinned = useRef(true);
  const current = thread.turns.at(-1);
  const running = current?.status === "running";
  const disabled = running || retrySeconds > 0;
  useEffect(() => {
    if (pinned.current && log.current) log.current.scrollTop = thread.turns.length === 1 ? 0 : log.current.scrollHeight;
  }, [thread.turns, expanded]);

  function ask(message: string) {
    if (!send(message)) return false;
    pinned.current = true;
    return true;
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
              <StatusBadge tone="neutral">Shop answers</StatusBadge>
            </div>
            <p className={`mt-1 text-sm ${page ? "" : "max-xl:[@media(max-height:640px)]:sr-only"}`}>Ask about sales and what to bake, with the records behind each answer.</p>
          </header>

          <ol
            ref={log} aria-label="Conversation" tabIndex={0}
            onScroll={(event) => {
              const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
              pinned.current = scrollHeight - scrollTop - clientHeight < 24;
            }}
            className={`grid gap-5 overflow-y-auto overscroll-contain p-4 pb-5 focus-visible:outline-2 focus-visible:-outline-offset-2 ${page ? "min-h-56 max-h-[max(16rem,calc(100dvh-32rem))]" : "min-h-0 max-xl:[@media(max-height:640px)]:min-h-36 max-xl:[@media(max-height:640px)]:p-3 xl:min-h-56"}`}
          >
            {!thread.turns.length && <li><EmptyState title="What would you like to know?">Ask about your best sellers or next bake. Answers use your signed-in shop’s available records, not the sample workspace. No orders or messages are sent.</EmptyState></li>}
            {thread.turns.map((turn) => <Turn key={turn.id} turn={turn} disabled={disabled} onRetry={() => ask(turn.request.question)} />)}
          </ol>
          <p className="sr-only" role="status">
            {running ? "Request sent. Waiting for your shop answer."
              : current?.error ? agentErrors[current.error.code].title
                : current?.status === "stopped" ? "Stopped waiting for this answer."
                  : current?.answer ? "Answer received. Evidence is available in the activity trail." : ""}
          </p>

          <div className="grid shrink-0 gap-3 border-t-2 border-border bg-background p-4 max-xl:[@media(max-height:640px)]:gap-2 max-xl:[@media(max-height:640px)]:p-3">
            <div className="flex flex-wrap gap-2.5 max-xl:[@media(max-height:640px)]:gap-1.5" aria-label="Suggested questions">
              {agentPrompts.map((prompt) => (
                <Button key={prompt.label} type="button" variant="neutral" size="xs" disabled={disabled} onClick={() => ask(prompt.question)}>{prompt.label}</Button>
              ))}
            </div>
            <form className="grid gap-2" onSubmit={(event) => { event.preventDefault(); if (ask(question)) setQuestion(""); }}>
              <Textarea
                label="Ask about your shop" placeholder="What should I bake more of this month?"
                rows={1} maxLength={agentQuestionLimit} value={question} onChange={(event) => setQuestion(event.target.value)}
                readOnly={running} className="min-h-12! resize-none! max-xl:[@media(max-height:640px)]:placeholder:text-xs"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 max-xl:[@media(max-height:640px)]:flex-nowrap max-xl:[@media(max-height:640px)]:[&_button]:shrink-0">
                <p className="uc-help">{retrySeconds > 0 ? `Try again in ${retrySeconds}s.` : "Read-only answers · nothing changed or sent."}</p>
                {running
                  ? <Button type="button" variant="neutral" size="sm" onClick={stop}>Stop</Button>
                  : <Button type="submit" size="sm" disabled={disabled || !question.trim()}><ArrowUp aria-hidden="true" /> Send</Button>}
              </div>
            </form>
          </div>
        </div>
      </Card>
    </Container>
  );
}
