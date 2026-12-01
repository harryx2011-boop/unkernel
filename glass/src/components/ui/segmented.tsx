// @harry/segmented: pick one of 2-5 options with a sliding thumb. Built on shadcn toggle-group;
// sliding thumb after Watermelon UI continuous-tabs (MIT), redone on the app's tokens. The thumb glides with
// no bounce; pass animated={false} when the app has its own reduce-motion switch.
import * as React from "react"
import { motion, useReducedMotion } from "motion/react"

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"

type SegmentedOption = { value: string; label: React.ReactNode; "aria-label"?: string; disabled?: boolean }

type SegmentedProps = {
  options: SegmentedOption[]
  value: string
  onValueChange: (value: string) => void
  size?: "sm" | "default"
  className?: string
  animated?: boolean
  disabled?: boolean
  /** "accent" fills the thumb with the primary colour, for apps whose selected state is a brand fill. */
  tone?: "neutral" | "accent"
  "aria-label": string
}

function Segmented({ options, value, onValueChange, size = "default", animated = true, disabled, tone = "neutral", className, ...rest }: SegmentedProps) {
  const id = React.useId()
  const still = useReducedMotion() || !animated
  return (
    <ToggleGroup
      type="single"
      value={value}
      // Radix sends "" when the active item is clicked again; a segmented control always keeps one.
      onValueChange={v => v && onValueChange(v)}
      aria-label={rest["aria-label"]}
      data-slot="segmented"
      data-tone={tone}
      disabled={disabled}
      className={cn("inline-flex rounded-full bg-[color:var(--h-subtle,var(--muted))] p-0.5", className)}
    >
      {options.map(o => (
        <ToggleGroupItem
          key={o.value}
          value={o.value}
          aria-label={o["aria-label"]}
          disabled={o.disabled}
          className={cn(
            "relative !rounded-full border-0 !bg-transparent px-3 font-normal text-[color:var(--h-subtle-fg,var(--muted-foreground))] shadow-none",
            tone === "accent" ? "data-[state=on]:text-primary-foreground hover:text-foreground" : "data-[state=on]:text-foreground hover:text-foreground",
            size === "sm" ? "h-6 text-xs" : "h-7 text-sm",
          )}
        >
          {o.value === value && (
            <motion.span
              layoutId={`${id}-thumb`}
              transition={still ? { duration: 0 } : { type: "spring", bounce: 0, duration: 0.3 }}
              className={cn("absolute inset-0 rounded-full shadow-sm", tone === "accent" ? "bg-primary" : "bg-background ring-1 ring-[color:var(--h-line,var(--border))]")}
              aria-hidden
            />
          )}
          <span className="relative z-10 inline-flex items-center gap-1.5">{o.label}</span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

export { Segmented, type SegmentedOption }
