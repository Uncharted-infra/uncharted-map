"use client";

import * as React from "react";
import { ArrowUp, Check, Copy, MessageSquare, Square, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { StatusBadge } from "./controls";
import type { AgentAnalysis, AgentResponse, AgentShoppingList, AskError, ChartRenderer, ToolCall } from "./agent-types";
import "./shared-kit.css";

export type { AgentAnalysis, AgentResponse, AgentShoppingList, AskError, ChartRenderer, ToolCall } from "./agent-types";

function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = React.useState<"idle" | "copied" | "error">("idle");
  return <div className="uc-copy"><Button type="button" variant="neutral" aria-label={label} onClick={async () => {
    try { await navigator.clipboard.writeText(text); setState("copied"); } catch { setState("error"); }
  }}>{state === "copied" ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}{state === "copied" ? "Copied" : "Copy"}</Button><span className="uc-help" role="status">{state === "error" ? "Copy unavailable. Select and copy the text instead." : ""}</span></div>;
}

export type AgentComposerProps = {
  onSend: (message: string) => void;
  pending?: boolean;
  onStop?: () => void;
  disabled?: boolean;
  disabledReason?: string;
  blockedCode?: "MFA_REQUIRED" | "RATE_LIMITED";
  shop?: string;
  timeRange?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  id?: string;
  sticky?: boolean;
};

export const AgentComposer = React.forwardRef<HTMLTextAreaElement, AgentComposerProps>(function AgentComposer({
  onSend, pending = false, onStop, disabled = false, disabledReason, blockedCode,
  shop, timeRange, value, onValueChange, id, sticky = true,
}, forwardedRef) {
  const autoId = React.useId();
  const inputId = id ?? `ask-${autoId}`;
  const textarea = React.useRef<HTMLTextAreaElement>(null);
  React.useImperativeHandle(forwardedRef, () => textarea.current!, []);
  const [draft, setDraft] = React.useState("");
  const [error, setError] = React.useState("");
  const message = value ?? draft;
  const reason = disabledReason ?? (blockedCode === "MFA_REQUIRED" ? "Verify your email to ask about your shop." : blockedCode === "RATE_LIMITED" ? "Please wait until you can ask again." : disabled ? "Asking is unavailable right now." : "");
  const blocked = disabled || !!blockedCode || !!disabledReason;
  const helpId = `${inputId}-help`;
  React.useLayoutEffect(() => {
    const node = textarea.current;
    if (!node) return;
    node.style.height = "auto";
    node.style.height = `${Math.min(8 * 24 + 24, Math.max(48, node.scrollHeight))}px`;
  }, [message]);
  const submit = () => {
    if (blocked || pending) return;
    if (!message.trim() || message.length > 500) { setError("Write a question between 1 and 500 characters."); return; }
    setError("");
    // The caller clears on success; failed or stopped requests retain the draft.
    onSend(message.trim());
  };
  return <form className={cn("uc-composer uc-agent-composer", sticky && "uc-composer-sticky")} onSubmit={event => { event.preventDefault(); submit(); }} aria-label="Ask about your shop" aria-busy={pending}>
    {(shop || timeRange) && <div className="uc-context-chips" aria-label="Question context">{shop && <span>{shop}</span>}{timeRange && <span>{timeRange}</span>}</div>}
    <label htmlFor={inputId} className="uc-eyebrow">Your question</label>
    <textarea ref={textarea} id={inputId} className="uc-agent-input" rows={1} maxLength={500} placeholder="What should I make more of this week?" value={message} disabled={blocked} readOnly={pending} aria-invalid={!!error} aria-describedby={`${helpId} ${inputId}-count`} onChange={event => {
      setDraft(event.target.value); onValueChange?.(event.target.value); setError("");
    }} onKeyDown={event => {
      if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); submit(); }
    }} />
    <div className="uc-between"><p id={`${inputId}-count`} className="uc-mono uc-help">{message.length}/500</p><div className="uc-actions"><span className="uc-help uc-keyboard-hint">Enter to send · Shift+Enter for a new line</span>{pending ? <Button type="button" variant="neutral" onClick={onStop} disabled={!onStop}><Square size={16} aria-hidden="true" />Stop</Button> : <Button type="submit" disabled={blocked || !message.trim() || message.length > 500}><ArrowUp size={18} aria-hidden="true" />Send</Button>}</div></div>
    <p id={helpId} className="uc-help" role={error ? "alert" : undefined}>{error || reason || (pending ? "Stop disconnects this request on your device; work already started may finish." : "Uses only your shop’s available data.")}</p>
  </form>;
});

export function SuggestionChips({ questions, onSelect, disabled = false, label = "Suggested questions" }: { questions: string[]; onSelect: (question: string) => void; disabled?: boolean; label?: string }) {
  return <div className="uc-suggestions" role="group" aria-label={label}>{questions.map(question => <Button key={question} type="button" variant="neutral" disabled={disabled} onClick={() => onSelect(question)}>{question}</Button>)}</div>;
}

export function OwnerTurn({ question, timestamp, source = "Web" }: { question: string; timestamp?: string; source?: "Web" | "Text message" }) {
  return <article className="uc-owner-turn"><p className="uc-eyebrow">You · {source}</p><p>{question}</p>{timestamp && <p className="uc-help">{timestamp}</p>}</article>;
}

export function AnalysisPanel({ analysis, renderChart }: { analysis: AgentAnalysis; renderChart?: ChartRenderer }) {
  return <section className="uc-analysis uc-stack" aria-label="Answer analysis"><div className="uc-between"><h4 className="uc-panel-title">What this is based on</h4><StatusBadge tone={analysis.confidence === "low" ? "attention" : "info"}>{analysis.confidence} confidence</StatusBadge></div><p>{analysis.basis}</p><ul className="uc-data-sources" aria-label="Data sources">{analysis.dataUsed.map((data, index) => <li key={`${data.source}-${index}`}><strong>{data.source}</strong><span className="uc-mono">{data.rows.length} {data.rows.length === 1 ? "row" : "rows"}</span></li>)}</ul>{analysis.dataUsed.length === 0 && <p className="uc-help">No source rows were returned.</p>}{analysis.chart && <figure className="uc-chart"><figcaption><strong>{analysis.chart.title}</strong><span className="uc-help">{analysis.chart.xLabel} · {analysis.chart.yLabel}</span></figcaption>{renderChart?.(analysis.chart)}<table><caption className="sr-only">{analysis.chart.title} data</caption><thead><tr><th scope="col">{analysis.chart.xLabel}</th><th scope="col">{analysis.chart.yLabel}</th></tr></thead><tbody>{analysis.chart.points.map((point, index) => <tr key={`${point.label}-${index}`}><th scope="row">{point.label}</th><td>{point.value.toLocaleString("en-US")}</td></tr>)}</tbody></table></figure>}</section>;
}

export function ShoppingListCard({ shoppingList, itemNames = {} }: { shoppingList: AgentShoppingList | null; itemNames?: Record<string, string> }) {
  if (!shoppingList) return null;
  const lines = shoppingList.lines.map(line => `${line.ingredient}: ${line.qty.toLocaleString("en-US")} ${line.unit}`);
  const missing = shoppingList.missingRecipes.map(id => itemNames[id] ?? id);
  const text = ["Shopping list", ...lines, ...(missing.length ? [`Not included — add confirmed recipes for: ${missing.join(", ")}`] : [])].join("\n");
  return <section className="uc-shopping uc-stack" aria-label="Shopping list"><div className="uc-between"><h4 className="uc-panel-title">Shopping list</h4><CopyButton text={text} label="Copy shopping list" /></div><p className="uc-help">Planning quantities from confirmed recipes. Check stock before buying.</p><ul>{shoppingList.lines.map((line, index) => <li key={`${line.ingredient}-${line.unit}-${index}`}><strong>{line.ingredient}</strong><span className="uc-mono">{line.qty.toLocaleString("en-US")} {line.unit}</span></li>)}</ul>{!lines.length && <p>No ingredients can be calculated yet.</p>}{missing.length > 0 && <div className="uc-missing-recipe"><strong>Add confirmed recipes</strong><p>{missing.join(", ")} {missing.length === 1 ? "is" : "are"} not included in these quantities.</p></div>}</section>;
}

export function ToolCallTrail({ calls }: { calls?: ToolCall[] | null }) {
  if (!calls?.length) return null;
  return <details className="uc-trail"><summary>Activity trail <span className="uc-mono">{calls.length} operations</span></summary><ol>{calls.map(call => <li key={call.id}><span className={`uc-trail-icon uc-trail-${call.status}`} aria-hidden="true">{call.status === "succeeded" ? <Check size={14} /> : call.status === "failed" ? <X size={14} /> : <span>·</span>}</span><div><div className="uc-between"><strong>{call.label}</strong><StatusBadge tone={call.status === "failed" ? "attention" : call.status === "running" ? "info" : "muted"}>{call.status}</StatusBadge></div><p>{call.detail}</p>{call.duration && <p className="uc-mono uc-help">{call.duration}</p>}</div></li>)}</ol></details>;
}

type LegacyAnswerProps = { response?: never; title: string; children: React.ReactNode; timestamp?: string };
type ContractAnswerProps = { response: AgentResponse; title?: string; children?: React.ReactNode; timestamp?: never };
export function AgentAnswer({ response, title, children, calls, source = "Web", timestamp, partial = false, renderChart, itemNames }: (LegacyAnswerProps | ContractAnswerProps) & { calls?: ToolCall[] | null; source?: "Web" | "Text message"; partial?: boolean; renderChart?: ChartRenderer; itemNames?: Record<string, string> }) {
  return <article className="uc-answer uc-agent-answer"><div className="uc-between"><span className="uc-eyebrow">Your shop, explained</span><StatusBadge tone={partial ? "attention" : "info"}>{partial ? "Partial answer" : source}</StatusBadge></div>{title && <h3 className="uc-panel-title">{title}</h3>}{response && <div className="uc-between"><StatusBadge tone={response.analysis.confidence === "low" ? "attention" : "info"}>{response.analysis.confidence} confidence</StatusBadge><time dateTime={response.generatedAt} className="uc-mono uc-help">{new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(response.generatedAt))} UTC</time></div>}<div className="uc-answer-body">{response ? <p>{response.answer}</p> : children}</div>{response && <><CopyButton text={response.answer} label="Copy answer" /><details className="uc-analysis-disclosure"><summary>Show analysis</summary><AnalysisPanel analysis={response.analysis} renderChart={renderChart} /></details><ShoppingListCard shoppingList={response.shoppingList} itemNames={itemNames} /></>}{!response && timestamp && <p className="uc-mono uc-help">{timestamp}</p>}<ToolCallTrail calls={calls} /></article>;
}

export function PendingState({ startedAt }: { startedAt?: number }) {
  const [mountedAt] = React.useState(() => Date.now());
  const [elapsed, setElapsed] = React.useState(0);
  React.useEffect(() => {
    const update = () => setElapsed(Math.max(0, Math.floor((Date.now() - (startedAt ?? mountedAt)) / 1000)));
    update(); const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, [startedAt, mountedAt]);
  return <div className="uc-pending"><span className="uc-block-loader" aria-hidden="true"><i /><i /><i /></span><div><p role="status">Working on it</p><p className="uc-mono uc-help" aria-live="off">{elapsed}s elapsed</p></div></div>;
}

const errorTitles: Record<AskError["code"], string> = { NOT_ENOUGH_DATA: "A little more history will help", RATE_LIMITED: "Give it a moment", INVALID_QUESTION: "Check your question", MFA_REQUIRED: "Verify to keep going", INTERNAL: "That didn’t go through", UNAUTHENTICATED: "Sign in to keep going", FORBIDDEN_SHOP: "This shop isn’t available" };
export function AskErrorCard({ error, onRetry, retryAt, verifyHref = "/verify", signInHref = "/login" }: { error: AskError; onRetry?: () => void; retryAt?: string; verifyHref?: string; signInHref?: string }) {
  const [now, setNow] = React.useState(() => Date.now());
  const retryTime = retryAt ? Date.parse(retryAt) : NaN;
  const seconds = Number.isFinite(retryTime) ? Math.max(0, Math.ceil((retryTime - now) / 1000)) : 0;
  React.useEffect(() => {
    if (error.code !== "RATE_LIMITED" || !Number.isFinite(retryTime)) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [error.code, retryTime]);
  return <section className="uc-ask-error uc-stack" role="alert"><div><p className="uc-eyebrow">Question not answered</p><h3 className="uc-panel-title">{errorTitles[error.code]}</h3></div><p>{error.message}</p>{error.code === "RATE_LIMITED" && <p className="uc-help" aria-live="off">{seconds > 0 ? `Try again in ${seconds}s.` : retryAt ? "You can try again now." : "Try again shortly. No retry time was returned."}</p>}<div className="uc-actions">{error.code === "MFA_REQUIRED" ? <a className="uc-agent-link" href={verifyHref}>Verify your email</a> : error.code === "UNAUTHENTICATED" ? <a className="uc-agent-link" href={signInHref}>Sign in</a> : error.code === "FORBIDDEN_SHOP" ? <a className="uc-agent-link" href="/dashboard">Back to your shop</a> : onRetry && (error.code === "INTERNAL" || error.code === "RATE_LIMITED") ? <Button type="button" variant="neutral" onClick={onRetry} disabled={error.code === "RATE_LIMITED" && seconds > 0}>Try again</Button> : null}</div></section>;
}

export function ShopLogEmpty({ questions, onSelect, dataDescription, disabled = false }: { questions: string[]; onSelect: (question: string) => void; dataDescription: string; disabled?: boolean }) {
  return <section className="uc-shop-log-empty uc-stack"><span className="uc-shop-log-mark" aria-hidden="true"><MessageSquare size={28} /></span><h3>Ask about your shop</h3><p>{dataDescription}</p><SuggestionChips questions={questions} onSelect={onSelect} disabled={disabled} /></section>;
}

export function ShopLogHistory({ turns, activeId, onSelect }: { turns: { id: string; question: string; timestamp?: string }[]; activeId?: string; onSelect: (id: string) => void }) {
  return <nav className="uc-log-history uc-stack" aria-label="Questions this session"><h3 className="uc-eyebrow">This session</h3>{turns.length ? <ol>{turns.map(turn => <li key={turn.id}><button type="button" aria-current={turn.id === activeId ? "true" : undefined} onClick={() => onSelect(turn.id)}><span>{turn.question}</span>{turn.timestamp && <span className="uc-help">{turn.timestamp}</span>}</button></li>)}</ol> : <p className="uc-help">Your questions will appear here on this device.</p>}</nav>;
}

export function NavbarAskEntry({ href = "/dashboard?ask=1#ask-composer", composerId = "ask-composer", onOpen, current = false }: { href?: string; composerId?: string; onOpen?: () => void; current?: boolean }) {
  const link = React.useRef<HTMLAnchorElement>(null);
  const focus = React.useCallback(() => {
    const input = document.getElementById(composerId);
    if (input instanceof HTMLTextAreaElement && !input.disabled) { input.focus(); input.scrollIntoView({ block: "nearest" }); return true; }
    return false;
  }, [composerId]);
  React.useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (onOpen) onOpen();
        else if (!focus()) link.current?.click();
      }
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [focus, onOpen]);
  return <a ref={link} className="uc-navbar-ask" href={href} aria-current={current ? "page" : undefined} onClick={event => { if (onOpen) { event.preventDefault(); onOpen(); } else if (focus()) event.preventDefault(); }}><MessageSquare size={20} aria-hidden="true" /><span>Ask about your shop</span><kbd>⌘ / Ctrl K</kbd></a>;
}
