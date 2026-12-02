"use client";

import * as React from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { Menu } from "@base-ui/react/menu";
import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { ArrowUp, Check, ChevronDown, LoaderCircle, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import "./shared-kit.css";
import { FadePanel, MotionBoundary } from "./motion";

export { Button } from "@/components/ui/button";
export { Input } from "@/components/ui/input";
export { Badge } from "@/components/ui/badge";
export { Price, formatPrice } from "@/components/ui/price";
export { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter, CardAction } from "@/components/ui/card";
export { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, TableCaption, TableFooter } from "@/components/ui/table";
export { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
export { Separator } from "@/components/ui/separator";
export { Label } from "@/components/ui/label";
export { default as Marquee } from "@/components/ui/marquee";

export function Field({ label, help, error, id, required, ...props }: React.ComponentProps<typeof Input> & { label: string; help?: string; error?: string }) {
  const generatedId = React.useId();
  const fieldId = id ?? generatedId;
  const hint = error ?? help;
  return <div className="uc-field"><label htmlFor={fieldId}>{label}{required && <span className="uc-help"> (required)</span>}</label><Input {...props} id={fieldId} required={required} aria-invalid={!!error || undefined} aria-describedby={hint ? `${fieldId}-hint` : undefined} />{hint && <p id={`${fieldId}-hint`} className={error ? "uc-error" : "uc-help"}>{error && <span aria-hidden="true">! </span>}{hint}</p>}</div>;
}

export function Textarea({ label, help, error, id, className, ...props }: React.ComponentProps<"textarea"> & { label: string; help?: string; error?: string }) {
  const generatedId = React.useId();
  const fieldId = id ?? generatedId;
  const hint = error ?? help;
  return <div className="uc-field"><label htmlFor={fieldId}>{label}</label><textarea {...props} id={fieldId} className={cn("uc-textarea", className)} aria-invalid={!!error || undefined} aria-describedby={hint ? `${fieldId}-hint` : undefined} />{hint && <p id={`${fieldId}-hint`} className={error ? "uc-error" : "uc-help"}>{hint}</p>}</div>;
}

export function Select({ label, options, id, className, ...props }: React.ComponentProps<"select"> & { label: string; options: { value: string; label: string }[] }) {
  const generatedId = React.useId();
  const fieldId = id ?? generatedId;
  return <div className="uc-field"><label htmlFor={fieldId}>{label}</label><div className="uc-select-wrap"><select {...props} id={fieldId} className={cn("uc-select", className)}>{options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select><ChevronDown aria-hidden="true" size={16} /></div></div>;
}

export function Checkbox({ label, className, ...props }: Omit<React.ComponentProps<"input">, "type"> & { label: string }) {
  return <label className={cn("uc-choice", className)}><span className="uc-choice-control"><input {...props} type="checkbox" /><span className="uc-choice-indicator" aria-hidden="true"><Check size={14} /></span></span><span>{label}</span></label>;
}

export function RadioGroup({ label, options, value, onValueChange }: { label: string; options: string[]; value: string; onValueChange: (value: string) => void }) {
  const name = React.useId();
  return <fieldset className="uc-radio-group"><legend>{label}</legend>{options.map(option => <label className="uc-choice" key={option}><span className="uc-choice-control"><input type="radio" name={name} checked={value === option} value={option} onChange={() => onValueChange(option)} /><span className="uc-choice-indicator" aria-hidden="true" /></span><span>{option}</span></label>)}</fieldset>;
}

export function Switch({ label, checked, onCheckedChange, disabled = false }: { label: string; checked: boolean; onCheckedChange: (checked: boolean) => void; disabled?: boolean }) {
  const id = React.useId();
  return <div className="uc-switch-row"><button id={id} className="uc-switch" type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onCheckedChange(!checked)}><span /></button><label htmlFor={id}>{label}</label></div>;
}

export function StatusBadge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "info" | "attention" | "muted" }) {
  return <span className={`uc-status uc-status-${tone}`}>{children}</span>;
}

export function Alert({ title, children, tone = "info", urgent = false }: { title: string; children: React.ReactNode; tone?: "info" | "attention" | "neutral"; urgent?: boolean }) {
  return <div className={`uc-alert uc-alert-${tone}`} role={urgent ? "alert" : undefined}><strong>{title}</strong><div>{children}</div></div>;
}

export function Avatar({ name, size = "default" }: { name: string; size?: "small" | "default" }) {
  return <span role="img" aria-label={name} className={`uc-avatar uc-avatar-${size}`}>{name.split(" ").map(word => word[0]).slice(0, 2).join("")}</span>;
}

export function Progress({ value, label }: { value: number; label: string }) {
  const bounded = Math.min(100, Math.max(0, value));
  return <div className="uc-progress-group"><div className="uc-between"><span>{label}</span><span className="uc-mono">{bounded}%</span></div><progress className="uc-progress" value={bounded} max={100} aria-label={label}>{bounded}%</progress></div>;
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("uc-skeleton", className)} />;
}

export function EmptyState({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return <div className="uc-empty"><span className="uc-empty-symbol" aria-hidden="true">↗</span><h3>{title}</h3><p>{children}</p>{action}</div>;
}

export function MetricCard({ label, value, detail, loading = false }: { label: string; value: string; detail: string; loading?: boolean }) {
  return <article className="uc-metric"><p className="uc-eyebrow">{label}</p>{loading ? <><Skeleton className="uc-skeleton-metric" /><span className="sr-only">Loading {label}</span></> : <p className="uc-metric-value">{value}</p>}<p className="uc-help">{detail}</p></article>;
}

export function NavigationItem({ children, href, current = false, icon, count }: { children: React.ReactNode; href: string; current?: boolean; icon?: React.ReactNode; count?: number }) {
  return <a className="uc-nav-item" href={href} aria-current={current ? "page" : undefined}>{icon}<span>{children}</span>{count !== undefined && <span className="uc-nav-count">{count}</span>}</a>;
}

export type TabsProps<Value extends string = string> = {
  tabs: { value: Value; label: string; content: React.ReactNode; disabled?: boolean }[];
  value?: Value;
  defaultValue?: Value;
  onValueChange?: (value: Value) => void;
  label?: string;
  className?: string;
};

export function Tabs<Value extends string = string>({ tabs, value, defaultValue, onValueChange, label = "Section", className }: TabsProps<Value>) {
  return (
    <MotionBoundary><TabsPrimitive.Root
      className={className}
      value={value}
      defaultValue={defaultValue ?? tabs.find(tab => !tab.disabled)?.value}
      onValueChange={next => {
        const selected = tabs.find(tab => tab.value === next && !tab.disabled);
        if (selected) onValueChange?.(selected.value);
      }}
    >
      <TabsPrimitive.List className="uc-tabs-list" aria-label={label}>
        {tabs.map(tab => <TabsPrimitive.Tab key={tab.value} className="uc-tab" value={tab.value} disabled={tab.disabled}>{tab.label}</TabsPrimitive.Tab>)}
      </TabsPrimitive.List>
      {tabs.map(tab => <TabsPrimitive.Panel key={tab.value} className="uc-tab-panel" value={tab.value} render={<FadePanel />}>{tab.content}</TabsPrimitive.Panel>)}
    </TabsPrimitive.Root></MotionBoundary>
  );
}

export function Dialog({ triggerLabel, title, description, children }: { triggerLabel: string; title: string; description: string; children: React.ReactNode }) {
  return <DialogPrimitive.Root><DialogPrimitive.Trigger className={buttonVariants({ variant: "neutral" })}>{triggerLabel}</DialogPrimitive.Trigger><DialogPrimitive.Portal><DialogPrimitive.Backdrop className="uc-backdrop" /><DialogPrimitive.Popup className="uc-dialog"><div className="uc-between"><DialogPrimitive.Title className="uc-panel-title">{title}</DialogPrimitive.Title><DialogPrimitive.Close className={buttonVariants({ variant: "neutral", size: "icon-lg" })} aria-label="Close dialog"><X size={16} /></DialogPrimitive.Close></div><DialogPrimitive.Description className="uc-help">{description}</DialogPrimitive.Description>{children}<DialogPrimitive.Close className={buttonVariants({ variant: "neutral", size: "lg" })}>Close</DialogPrimitive.Close></DialogPrimitive.Popup></DialogPrimitive.Portal></DialogPrimitive.Root>;
}

export type SheetProps = {
  title: string;
  description: string;
  children: React.ReactNode;
  triggerLabel?: string;
  trigger?: React.ReactElement;
  side?: "left" | "right" | "bottom";
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  footer?: React.ReactNode;
};

/** Modal side panel with Base UI focus trapping, scroll locking and dismissal. */
export function Sheet({ title, description, children, triggerLabel, trigger, side = "right", open, defaultOpen, onOpenChange, footer }: SheetProps) {
  return (
    <DialogPrimitive.Root open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      {trigger ? <DialogPrimitive.Trigger render={trigger} /> : triggerLabel ? <DialogPrimitive.Trigger className={buttonVariants({ variant: "neutral" })}>{triggerLabel}</DialogPrimitive.Trigger> : null}
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="uc-backdrop" />
        <DialogPrimitive.Popup className={`uc-sheet uc-sheet-${side}`}>
          <header className="uc-between">
            <DialogPrimitive.Title className="uc-panel-title">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close className={buttonVariants({ variant: "neutral", size: "icon-lg" })} aria-label="Close panel"><X size={16} /></DialogPrimitive.Close>
          </header>
          <DialogPrimitive.Description className="uc-help">{description}</DialogPrimitive.Description>
          <div className="uc-sheet-body">{children}</div>
          <footer className="uc-actions">
            {footer}
            <DialogPrimitive.Close className={buttonVariants({ variant: "neutral", size: "lg" })}>Close panel</DialogPrimitive.Close>
          </footer>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** Bottom-sheet default; the same modal semantics and public API as Sheet. */
export function Drawer({ side = "bottom", ...props }: SheetProps) {
  return <Sheet {...props} side={side} />;
}

export function DropdownMenu({ label, items, onSelect }: { label: string; items: string[]; onSelect: (item: string) => void }) {
  return <Menu.Root><Menu.Trigger className={buttonVariants({ variant: "neutral" })}>{label}<ChevronDown size={16} /></Menu.Trigger><Menu.Portal><Menu.Positioner sideOffset={8}><Menu.Popup className="uc-menu">{items.map(item => <Menu.Item key={item} className="uc-menu-item" onClick={() => onSelect(item)}>{item}</Menu.Item>)}</Menu.Popup></Menu.Positioner></Menu.Portal></Menu.Root>;
}

export function Popover({ label, title, children }: { label: string; title: string; children: React.ReactNode }) {
  return <PopoverPrimitive.Root><PopoverPrimitive.Trigger className={buttonVariants({ variant: "neutral" })}>{label}</PopoverPrimitive.Trigger><PopoverPrimitive.Portal><PopoverPrimitive.Positioner sideOffset={8}><PopoverPrimitive.Popup className="uc-popover"><PopoverPrimitive.Title className="uc-panel-title">{title}</PopoverPrimitive.Title><PopoverPrimitive.Description>{children}</PopoverPrimitive.Description><PopoverPrimitive.Close className={buttonVariants({ variant: "neutral", size: "sm" })}>Got it</PopoverPrimitive.Close></PopoverPrimitive.Popup></PopoverPrimitive.Positioner></PopoverPrimitive.Portal></PopoverPrimitive.Root>;
}

export function Tooltip({ label, children }: { label: string; children: React.ReactElement }) {
  return <TooltipPrimitive.Provider><TooltipPrimitive.Root><TooltipPrimitive.Trigger render={children} /><TooltipPrimitive.Portal><TooltipPrimitive.Positioner sideOffset={8}><TooltipPrimitive.Popup className="uc-tooltip">{label}</TooltipPrimitive.Popup></TooltipPrimitive.Positioner></TooltipPrimitive.Portal></TooltipPrimitive.Root></TooltipPrimitive.Provider>;
}

export type ToolCall = { id: string; label: string; detail: string; status: "queued" | "running" | "succeeded" | "failed" | "canceled"; duration?: string };

export function ToolCallTrail({ calls }: { calls: ToolCall[] }) {
  return <details className="uc-trail"><summary>Activity trail <span className="uc-mono">{calls.length} operations</span></summary><ol>{calls.map(call => <li key={call.id}><span className={`uc-trail-icon uc-trail-${call.status}`} aria-hidden="true">{call.status === "succeeded" ? <Check size={14} /> : call.status === "failed" ? <X size={14} /> : <span>·</span>}</span><div><div className="uc-between"><strong>{call.label}</strong><StatusBadge tone={call.status === "failed" ? "attention" : call.status === "running" ? "info" : "muted"}>{call.status}</StatusBadge></div><p>{call.detail}</p>{call.duration && <p className="uc-mono uc-help">{call.duration}</p>}</div></li>)}</ol></details>;
}

export function AgentAnswer({ title, children, calls, source = "Web", timestamp = "Demo · not live data", partial = false }: { title: string; children: React.ReactNode; calls: ToolCall[]; source?: "Web" | "Text message"; timestamp?: string; partial?: boolean }) {
  return <article className="uc-answer"><div className="uc-between"><span className="uc-eyebrow">Uncharted assistant</span><StatusBadge tone={partial ? "attention" : "info"}>{partial ? "Partial answer" : source}</StatusBadge></div><h3 className="uc-panel-title">{title}</h3><div className="uc-answer-body">{children}</div><p className="uc-mono uc-help">{timestamp}</p><ToolCallTrail calls={calls} /></article>;
}

export function AgentComposer({ onSend, pending = false, onStop, disabled = false }: { onSend: (message: string) => void; pending?: boolean; onStop?: () => void; disabled?: boolean }) {
  const [message, setMessage] = React.useState("");
  const [error, setError] = React.useState("");
  return <form className="uc-composer" onSubmit={event => { event.preventDefault(); if (!message.trim()) { setError("Write a question first."); return; } onSend(message.trim()); setMessage(""); setError(""); }}><Textarea label="Ask Uncharted" placeholder="What should I make more of this week?" value={message} onChange={event => setMessage(event.target.value)} disabled={disabled || pending} error={error} rows={2} /><div className="uc-between"><p className="uc-help">Uses only your shop’s available data.</p>{pending ? <Button type="button" variant="neutral" onClick={onStop} disabled={!onStop}>Stop</Button> : <Button type="submit" disabled={disabled || !message.trim()} aria-label="Send question"><ArrowUp size={16} />Send</Button>}</div></form>;
}

export function ApprovalCard({ title, children, onApprove, onCancel, pending = false }: { title: string; children: React.ReactNode; onApprove: () => void; onCancel: () => void; pending?: boolean }) {
  return <section className="uc-approval"><StatusBadge tone="attention">Needs your approval</StatusBadge><h3 className="uc-panel-title">{title}</h3><div>{children}</div><div className="uc-actions"><Button onClick={onApprove} disabled={pending} aria-busy={pending}>{pending && <LoaderCircle className="uc-spin" />}{pending ? "Applying…" : "Approve change"}</Button><Button variant="neutral" onClick={onCancel} disabled={pending}>Cancel</Button></div></section>;
}
