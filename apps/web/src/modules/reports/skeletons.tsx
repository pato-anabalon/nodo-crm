import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * What each panel shows while its own query runs.
 *
 * One per panel rather than one for the page: changing the period shouldn't
 * blank the whole screen, and a panel that resolves first has no reason to wait
 * for the slowest one.
 *
 * The shapes match what replaces them, so nothing jumps when the data lands.
 */
export function StatsSkeleton({ tiles = 5 }: { tiles?: number }) {
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: tiles }, (_, index) => (
          <div
            key={index}
            className={`space-y-2 bg-card p-5 ${index === tiles - 1 ? "sm:col-span-2 lg:col-span-1" : ""}`}
          >
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-3 w-20" />
          </div>
        ))}
      </div>
    </Card>
  );
}

export function PanelSkeleton({ rows = 4, height = "h-4" }: { rows?: number; height?: string }) {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-5 w-40" />
      </CardHeader>
      <CardContent className="space-y-3">
        {Array.from({ length: rows }, (_, index) => (
          <Skeleton key={index} className={`${height} w-full`} />
        ))}
      </CardContent>
    </Card>
  );
}

export function ChartSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-5 w-40" />
      </CardHeader>
      <CardContent className="space-y-3">
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </CardContent>
    </Card>
  );
}
