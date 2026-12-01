"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export default function Marquee({ items, className, itemClassName, trackClassName }: { items: ReactNode[]; className?: string; itemClassName?: string; trackClassName?: string }) {
  const [paused, setPaused] = useState(false);
  const style = { animationPlayState: paused ? "paused" as const : "running" as const };
  return <div className={cn("relative overflow-hidden border-y-2 border-border bg-secondary-background text-foreground", className)}><div className="relative flex overflow-hidden pr-28"><div className={cn("motion-safe:animate-marquee whitespace-nowrap py-6 motion-reduce:whitespace-normal", trackClassName)} style={style}>{items.map((item, index) => <span key={index} className={cn("mx-4 inline-block text-2xl", itemClassName)}>{item}</span>)}</div><div aria-hidden="true" className={cn("absolute top-0 motion-safe:animate-marquee2 whitespace-nowrap py-6 motion-reduce:hidden", trackClassName)} style={style}>{items.map((item, index) => <span key={index} className={cn("mx-4 inline-block text-2xl", itemClassName)}>{item}</span>)}</div></div><button type="button" className="min-h-11 min-w-11 absolute right-2 top-1/2 -translate-y-1/2 rounded-base border-2 border-black bg-white px-3 py-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:hidden" aria-pressed={paused} onClick={() => setPaused(!paused)}>{paused ? "Resume" : "Pause"} motion</button></div>;
}
