import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { pageWindow } from "@/lib/pagination";

/**
 * The kit's pager: numbers, the current one in a filled circle, arrows either
 * side. Links rather than buttons, so every page has an address and opens in a
 * new tab. Rendered on the server, which is what lets `href` be a function;
 * the words come in translated.
 */
export function Pagination({
  page,
  pageCount,
  href,
  summary,
  previousLabel,
  nextLabel,
  className,
}: {
  page: number;
  pageCount: number;
  href: (page: number) => string;
  /** "Page 2 of 9", already worded. */
  summary: string;
  previousLabel: string;
  nextLabel: string;
  className?: string;
}) {
  if (pageCount <= 1) return null;

  // 32 under a pointer, as the kit draws it; 44 under a finger.
  const step = "flex size-8 items-center justify-center rounded-full text-sm transition-colors pointer-coarse:size-11";

  return (
    <nav className={cn("flex flex-wrap items-center justify-between gap-3", className)} aria-label={summary}>
      <span className="text-sm text-muted-foreground">{summary}</span>

      <div className="flex items-center gap-1">
        {page > 1 ? (
          <Link href={href(page - 1)} className={cn(step, "text-muted-foreground hover:bg-muted")} aria-label={previousLabel}>
            <ChevronLeft className="size-4" />
          </Link>
        ) : null}

        {pageWindow(page, pageCount).map((slot, index) =>
          slot === "gap" ? (
            <span key={`gap-${index}`} className={cn(step, "text-muted-foreground")} aria-hidden>
              …
            </span>
          ) : (
            <Link
              key={slot}
              href={href(slot)}
              aria-current={slot === page ? "page" : undefined}
              className={cn(
                step,
                "tabular-nums",
                slot === page
                  ? "bg-primary font-medium text-primary-foreground"
                  : "text-foreground/80 hover:bg-muted",
              )}
            >
              {slot}
            </Link>
          ),
        )}

        {page < pageCount ? (
          <Link href={href(page + 1)} className={cn(step, "text-muted-foreground hover:bg-muted")} aria-label={nextLabel}>
            <ChevronRight className="size-4" />
          </Link>
        ) : null}
      </div>
    </nav>
  );
}
