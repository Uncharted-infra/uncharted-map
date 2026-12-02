"use client";

import * as React from "react";
import { AnimatePresence, LazyMotion, MotionConfig, useIsPresent, type FeatureBundle } from "motion/react";
import * as m from "motion/react-m";
import { createMotionPreferenceStore, getMotionPolicy } from "@/lib/data/design-kit-motion.mjs";
import { cn } from "@/lib/utils";
import "./shared-kit.css";

const Ready = React.createContext(false);
const ease = [0.2, 0, 0, 1] as const;
const preference = createMotionPreferenceStore(typeof window === "undefined" ? undefined : window.matchMedia?.bind(window));
function useMotionPreference() {
  return React.useSyncExternalStore(preference.subscribe, preference.getSnapshot, preference.getServerSnapshot);
}

export function MotionBoundary({ children, layout = false }: { children: React.ReactNode; layout?: boolean }) {
  const [ready, setReady] = React.useState(false);
  const active = React.useRef(false);
  React.useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  const features = React.useCallback(() => {
    const bundle = layout ? import("./motion-layout-features") : import("./motion-features");
    return bundle.then(module => {
      if (active.current) React.startTransition(() => setReady(true));
      return module.default;
    }).catch(() => {
      // Optional animation must fail open: keep ready=false and the visible static UI.
      // LazyMotion accepts a pending bundle; no animation feature is installed on failure.
      return new Promise<FeatureBundle>(() => {});
    });
  }, [layout]);
  return <MotionConfig reducedMotion="user"><LazyMotion features={features} strict><Ready.Provider value={ready}>{children}</Ready.Provider></LazyMotion></MotionConfig>;
}

/** Compose with Base UI's render prop; Base UI retains panel semantics and mounting. */
export const FadePanel = React.forwardRef<HTMLDivElement, React.ComponentPropsWithoutRef<typeof m.div>>(function FadePanel(props, ref) {
  const policy = getMotionPolicy(useMotionPreference(), React.useContext(Ready), "control");
  return <m.div {...props} ref={ref} initial={policy.enabled ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ duration: policy.duration, ease }} />;
});

export type MotionListItem = { id: string; content: React.ReactNode };
export type MotionListProps = {
  items: MotionListItem[];
  label: string;
  className?: string;
  itemClassName?: string;
};

const ListItem = React.forwardRef<HTMLLIElement, { item: MotionListItem; className?: string }>(function ListItem({ item, className }, ref) {
  const present = useIsPresent();
  const policy = getMotionPolicy(useMotionPreference(), React.useContext(Ready), "list");
  return <m.li ref={ref} className={className} inert={!present} aria-hidden={!present || undefined}
    layout={policy.enabled ? "position" : false}
    initial={policy.enabled ? { opacity: 0, y: 4 } : false}
    animate={{ opacity: 1, y: 0 }}
    exit={policy.enabled ? { opacity: 0 } : undefined}
    transition={{ duration: policy.duration, ease }}>{item.content}</m.li>;
});

/** Stable IDs animate changes, not sorting. Keep totals/status and live announcements outside.
 * The explicit list role preserves Safari semantics when CSS hides list markers. */
export function MotionList({ items, label, className, itemClassName }: MotionListProps) {
  return <MotionBoundary layout><ul role="list" className={cn("uc-motion-list", className)} aria-label={label}>
    <AnimatePresence initial={false} mode="popLayout">
      {items.map(item => <ListItem key={item.id} item={item} className={itemClassName} />)}
    </AnimatePresence>
  </ul></MotionBoundary>;
}
