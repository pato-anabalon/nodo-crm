import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Previous, this and next week, as links: the week is in the address, so a
 * timesheet can be sent to somebody and opens on the same week.
 */
export function WeekNav({
  label,
  previousHref,
  nextHref,
  currentHref,
  labels,
}: {
  label: string;
  previousHref: string;
  nextHref: string;
  /** Null when this already is the current week. */
  currentHref: string | null;
  labels: { previous: string; next: string; current: string };
}) {
  const arrow =
    "flex size-10 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* One control, as the kit draws a date range: the week between its
          arrows, in a box of its own, the calendar saying what it is. */}
      <div className="inline-flex h-10 items-stretch overflow-hidden rounded-lg border bg-card">
        <Link href={previousHref} aria-label={labels.previous} className={`${arrow} border-r`}>
          <ChevronLeft className="size-4" />
        </Link>
        <p className="flex min-w-44 items-center justify-center gap-2 px-3 text-sm font-medium tabular-nums">
          <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
          {label}
        </p>
        <Link href={nextHref} aria-label={labels.next} className={`${arrow} border-l`}>
          <ChevronRight className="size-4" />
        </Link>
      </div>
      {currentHref ? (
        <Button asChild variant="outline">
          <Link href={currentHref}>{labels.current}</Link>
        </Button>
      ) : null}
    </div>
  );
}
