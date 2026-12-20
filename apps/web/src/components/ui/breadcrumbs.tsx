import type * as React from "react"
import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { cn } from "cn"

export type Crumb = { label: React.ReactNode; href?: string }

/**
 * The kit's page header path, under the title: where this page hangs from,
 * each step a link but the last, which is where the reader already is. It is
 * also the way back, so a page that has it needs no arrow of its own.
 */
export function Breadcrumbs({ items, label, className }: { items: Crumb[]; label: string; className?: string }) {
  return (
    <nav aria-label={label} className={cn("text-sm text-muted-foreground", className)}>
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((item, index) => (
          <li key={index} className="flex items-center gap-1">
            {index > 0 ? <ChevronRight className="size-3.5 shrink-0" aria-hidden /> : null}
            {item.href ? (
              <Link href={item.href} className="hover:text-foreground hover:underline">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}
