import Link from "next/link";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { siteOrigin } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";

const steps = ["Google sign-in", "Shop approval", "Email verification"];

export function OwnerSignInScreen({
  step,
  title,
  description,
  children,
}: {
  step: 1 | 2 | 3;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-5 py-8">
      <div className="w-full max-w-lg space-y-5">
        <Link href={siteOrigin()} className="inline-flex min-h-11 items-center gap-2 rounded-base font-display text-xl font-extrabold focus-visible:ring-2 focus-visible:ring-border focus-visible:ring-offset-2 focus-visible:outline-none">
          <span aria-hidden="true" className="size-5 border-2 border-border bg-main shadow-[2px_2px_0_var(--border)]" />
          Uncharted
        </Link>
        <Card className="gap-6 p-5 sm:p-8">
          <div className="space-y-3">
            <p className="font-mono text-xs font-bold tracking-widest uppercase">Owner access</p>
            <h1 className="font-display text-4xl leading-none font-extrabold tracking-tight sm:text-5xl">{title}</h1>
            <p className="text-base leading-relaxed">{description}</p>
          </div>
          {children}
        </Card>
        <ol aria-label="Owner sign-in steps" className="grid grid-cols-3 divide-x-2 divide-border overflow-hidden rounded-base border-2 border-border bg-secondary-background shadow-shadow">
          {steps.map((label, index) => (
            <li key={label} aria-current={index + 1 === step ? "step" : undefined} className={cn("grid content-start justify-items-start gap-2 px-2 py-3 sm:px-4", index + 1 === step && "bg-main text-main-foreground")}>
              <span aria-hidden="true" className="font-mono text-xs font-bold">0{index + 1}</span>
              <span className="text-xs leading-tight font-bold sm:text-sm">{label}</span>
            </li>
          ))}
        </ol>
      </div>
    </main>
  );
}
