// @harry/icon-button: an icon-only button that always has a name and a tooltip (with an optional shortcut).
// Built on shadcn button + tooltip + kbd. Needs a <TooltipProvider> near the app root.
import * as React from "react"

import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

type IconButtonProps = Omit<React.ComponentProps<typeof Button>, "size" | "children"> & {
  /** Accessible name and tooltip text. Required: an icon alone has no name. */
  label: string
  icon: React.ReactNode
  shortcut?: string
  size?: "sm" | "default" | "lg"
  side?: React.ComponentProps<typeof TooltipContent>["side"]
}

// Plain size="icon" plus a size class, so older shadcn buttons without icon-sm/icon-lg work too.
const SIZE = { sm: "size-7", default: "", lg: "size-9" } as const

// forwardRef: a <ToolbarItem> (Radix asChild) needs the button element on React 18 as well as 19.
const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, icon, shortcut, size = "default", variant = "ghost", side, className, ...props },
  ref,
) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          ref={ref}
          variant={variant}
          size="icon"
          aria-label={label}
          data-slot="icon-button"
          className={cn("text-[color:var(--h-subtle-fg,var(--muted-foreground))] hover:text-foreground", SIZE[size], className)}
          {...props}
        >
          {icon}
        </Button>
      </TooltipTrigger>
      <TooltipContent {...(side && { side })} className="flex items-center gap-2">
        {label}
        {shortcut && <Kbd>{shortcut}</Kbd>}
      </TooltipContent>
    </Tooltip>
  )
})

export { IconButton }
