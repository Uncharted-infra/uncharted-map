import * as React from "react"

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "flex h-11 min-h-11 w-full min-w-11 rounded-base border-2 border-border bg-secondary-background selection:bg-main selection:text-main-foreground px-3 py-2 text-base md:text-sm font-base text-foreground file:border-0 file:bg-transparent file:text-sm file:font-heading placeholder:text-foreground/65 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-sand-deep disabled:border-dashed aria-invalid:border-dashed aria-invalid:ring-2 aria-invalid:ring-black aria-invalid:ring-offset-2",
        className,
      )}
      {...props}
    />
  )
}

export { Input }
