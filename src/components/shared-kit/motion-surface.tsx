import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import "./shared-kit.css";

/** Server-compatible enter-only fade: never waits for JavaScript or hides content. */
export function MotionSurface({ className, ...props }: ComponentProps<"div">) {
  return <div {...props} className={cn("uc-motion-enter", className)} />;
}
