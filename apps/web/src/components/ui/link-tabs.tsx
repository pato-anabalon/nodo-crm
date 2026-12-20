import type * as React from "react"
import Link from "next/link"
import { cn } from "cn"

export type LinkTab = { href: string; label: React.ReactNode; active: boolean }

/**
 * Tabs that are addresses: a list's sections, where each one is a page that
 * reloads, can be shared and opens in a new tab. The same two looks as
 * `Tabs` — `line` is the kit's (semibold words, the chosen one in the
 * company's colour over its underline), `segmented` the pill row for a second,
 * smaller choice beside it.
 */
export function LinkTabs({
  tabs,
  variant = "line",
  label,
  className,
}: {
  tabs: LinkTab[]
  variant?: "line" | "segmented"
  /** What the row chooses between, for a screen reader. */
  label?: string
  className?: string
}) {
  if (variant === "segmented") {
    return (
      <nav aria-label={label} className={cn("inline-flex h-9 w-fit items-center rounded-lg bg-muted p-[3px]", className)}>
        {tabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={tab.active ? "page" : undefined}
            className={cn(
              "flex h-full items-center rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors",
              tab.active ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
    )
  }

  return (
    // The line is drawn inside (an inset shadow) so the underline can sit on
    // it, and the row scrolls sideways when a phone can't fit it.
    <nav aria-label={label} className={cn("flex gap-6 overflow-x-auto shadow-[inset_0_-1px_0_var(--border)]", className)}>
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            "shrink-0 border-b-2 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors",
            tab.active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  )
}
