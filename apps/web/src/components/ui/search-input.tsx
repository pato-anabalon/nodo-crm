import * as React from "react"
import { Search } from "lucide-react"
import { cn } from "cn"
import { Input } from "@/components/ui/input"

/**
 * The kit's search field: a magnifier inside the box. Without an `id` (no
 * <label> pointing at it) the placeholder is also the field's name for a
 * screen reader, since a list's search usually has no label on screen.
 */
function SearchInput({ className, placeholder, ...props }: React.ComponentProps<"input">) {
  return (
    <div className={cn("relative w-full max-w-xs", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        placeholder={placeholder}
        // A field with an `id` has a <label> of its own, which names it.
        aria-label={props["aria-label"] ?? (props.id ? undefined : placeholder)}
        className="pl-10"
        {...props}
      />
    </div>
  )
}

export { SearchInput }
