"use client";

import Link from "next/link";
import { Alert, Button, EmptyState, Skeleton } from "@/components/shared-kit/controls";
import { prototypePath, type PreviewRole, type PreviewState } from "@/lib/data/design-prototype";

export function ScreenHeading({ eyebrow, title, children, action }: { eyebrow: string; title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return <header className="uc-screen-heading"><div><p className="uc-eyebrow">{eyebrow}</p><h1>{title}</h1><p>{children}</p></div>{action}</header>;
}
export function DataBoundary({ state, onRetry, children }: { state: PreviewState; onRetry: () => void; children: React.ReactNode }) {
  if (state === "loading") return <section className="uc-demo-surface uc-stack" role="status" aria-label="Loading specimen"><Skeleton /><Skeleton className="uc-skeleton-metric" /><Skeleton /><p>Loading your shop’s information…</p></section>;
  if (state === "empty") return <EmptyState title="A fresh start">There’s nothing in this period yet. Change the period or connect your first source.</EmptyState>;
  if (state === "error") return <Alert title="We couldn’t load this view" tone="attention" urgent><p>Your existing records are safe. Try again; no changes were applied.</p><Button variant="neutral" onClick={onRetry}>Try again</Button></Alert>;
  return children;
}
export function AccessState({ role }: { role: PreviewRole }) {
  return <EmptyState title="Owner access required" action={<Link className="uc-proto-link" href={prototypePath(role, role)}>Back to your workspace ↗</Link>}>Your {role} workspace doesn’t include finances, payouts or team settings. Ask the shop owner if your responsibilities have changed.</EmptyState>;
}
export function DemoNotice() {
  return <p className="uc-help">Design preview only. Changes are local specimens and reset on reload; no shop records, messages or payments are changed.</p>;
}
