import { Suspense } from "react";
import { cn } from "@/lib/utils";
import { getTranslations } from "next-intl/server";
import { can, requireCompanyContext } from "@/lib/auth/session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney, formatNumber } from "@/lib/format";
import { periodFromParams, previousPeriod } from "@/modules/reports/period";
import {
  breakdownFor,
  decisionTiming,
  firstReportYear,
  leadFunnel,
  quoteSeries,
  repPerformance,
  type Bucket,
  type DisplayAs,
} from "@/modules/reports/service";
import { percentChange } from "@/modules/reports/metrics";
import { acceptanceRate } from "@/modules/reports/series";
import { measure } from "@/modules/reports/metrics";
import { PeriodFilter } from "@/modules/reports/period-filter";
import { StatusDonut } from "@/modules/reports/donut";
import { TrendChart } from "@/modules/reports/trend-chart";
import { SeriesTable } from "@/modules/reports/series-table";
import { FunnelChart } from "@/modules/reports/funnel";
import { RepTable } from "@/modules/reports/rep-table";
import { Delta } from "@/modules/reports/delta";
import {
  ChartSkeleton,
  PanelSkeleton,
  StatsSkeleton,
} from "@/modules/reports/skeletons";

export async function generateMetadata() {
  const t = await getTranslations("reports");
  return { title: t("title") };
}

type Params = Record<string, string | string[] | undefined>;

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const ctx = await requireCompanyContext();
  const t = await getTranslations("reports");

  if (!can(ctx, "reports.read")) {
    return <p className="text-sm text-muted-foreground">{t("noAccess")}</p>;
  }

  const raw = await searchParams;

  // Every panel fetches its own data and suspends on its own. The key changes
  // with any filter, which is what makes React show the skeleton again instead
  // of leaving the previous period's figures on screen while the new ones load.
  // The donut and trend panels below are the exceptions, on purpose.
  const key = new URLSearchParams(
    Object.entries(raw).map(([name, value]) => [
      name,
      String(Array.isArray(value) ? value[0] : (value ?? "")),
    ]),
  ).toString();

  const currentYear = new Date().getFullYear();
  const earliestYear = await firstReportYear(ctx);
  const years = Array.from(
    { length: currentYear - earliestYear + 1 },
    (_, i) => currentYear - i,
  );

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-title-2">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      <Suspense fallback={null}>
        <PeriodFilter years={years} />
      </Suspense>

      <Suspense key={`stats-${key}`} fallback={<StatsSkeleton />}>
        <StatsPanel params={raw} />
      </Suspense>

      {/* `grid-cols-1` and `min-w-0`, not the defaults: a grid's implicit column is
          `auto`, which grows to the widest thing inside it, so on a phone the
          trend chart's own minimum pushed the whole panel past the screen. */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="min-w-0 lg:col-span-2">
          {/* No `key` here, unlike its siblings: the donut keeps the previous
              period's ring on screen through the filter's transition instead
              of remounting to a skeleton, and animates into the new shares
              once they land (see the hooks in `donut.tsx`). */}
          <Suspense fallback={<ChartSkeleton />}>
            <BreakdownPanel params={raw} />
          </Suspense>
        </div>

        <div className="min-w-0 lg:col-span-3">
          {/* No `key` here either, same reason as the donut beside it: it
              keeps its previous curve on screen and tweens into the new one
              instead of remounting to a skeleton (see `trend-chart.tsx`). */}
          <Suspense fallback={<ChartSkeleton />}>
            <TrendPanel params={raw} />
          </Suspense>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Suspense
          key={`funnel-${key}`}
          fallback={<PanelSkeleton rows={3} height="h-10" />}
        >
          <FunnelPanel params={raw} />
        </Suspense>

        <Suspense key={`timing-${key}`} fallback={<PanelSkeleton rows={3} />}>
          <TimingPanel params={raw} />
        </Suspense>
      </div>

      {can(ctx, "quotes.read.all") ? (
        <Suspense key={`reps-${key}`} fallback={<PanelSkeleton rows={4} />}>
          <RepPanel params={raw} />
        </Suspense>
      ) : null}
    </div>
  );
}

/** What the company measures in, shared by every panel that shows money. */
async function money() {
  const ctx = await requireCompanyContext();
  return (value: number) =>
    formatMoney(value, ctx.company.currency, ctx.company.formatLocale);
}

function pickFrom(params: Params): DisplayAs {
  if (params.display === "count") return "count";
  if (params.display === "average") return "average";
  return "value";
}

/** The period's headline figures, each against the same period before it. */
async function StatsPanel({ params }: { params: Params }) {
  const ctx = await requireCompanyContext();
  const t = await getTranslations("reports");
  const period = periodFromParams(params);
  const before = previousPeriod(period);
  const display = pickFrom(params);

  const [current, previous] = await Promise.all([
    breakdownFor(period.from.toISOString(), period.to.toISOString()),
    breakdownFor(before.from.toISOString(), before.to.toISOString()),
  ]);

  const format = await money();
  // Both money measures are shown as money; only the headcount is a plain number.
  const show = (bucket: Bucket) =>
    display === "count"
      ? formatNumber(bucket.count, ctx.company.formatLocale)
      : format(measure(bucket, display));
  const pick = (bucket: Bucket) => measure(bucket, display);

  const tiles = [
    { key: "sent", bucket: current.sent, was: previous.sent, color: null },
    {
      key: "accepted",
      bucket: current.accepted,
      was: previous.accepted,
      color: "var(--quote-accepted)",
    },
    {
      key: "declined",
      bucket: current.declined,
      was: previous.declined,
      color: "var(--quote-declined)",
    },
    {
      key: "awaiting",
      bucket: current.awaiting,
      was: previous.awaiting,
      color: "var(--quote-awaiting)",
    },
    {
      key: "expired",
      bucket: current.expired,
      was: previous.expired,
      color: "var(--status-expired)",
    },
  ];

  return (
    // One card cut into cells, the kit's statistics strip, as on the overview.
    // The cells sit a pixel apart on the border's colour, so the lines between
    // them follow however many fit in a row; the fifth spans the last row of
    // two rather than leaving a hole.
    <Card className="gap-0 overflow-hidden py-0">
      <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-2 lg:grid-cols-5">
        {tiles.map((tile, index) => (
          <div
            key={tile.key}
            className={cn("min-w-0 space-y-1 bg-card p-5", index === tiles.length - 1 && "sm:col-span-2 lg:col-span-1")}
          >
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              {tile.color ? (
                <span aria-hidden className="size-2.5 rounded-[2px]" style={{ background: tile.color }} />
              ) : null}
              {t(tile.key)}
            </p>
            <p className="truncate text-title-2 tabular-nums">{show(tile.bucket)}</p>
            <p className="text-xs text-muted-foreground">{t("quoteCount", { count: tile.bucket.count })}</p>
            <p className="pt-1">
              <Delta change={percentChange(pick(tile.bucket), pick(tile.was))} previousLabel={before.label} />
            </p>
          </div>
        ))}
      </div>
    </Card>
  );
}

/**
 * What became of every quote that was ever live in this period: answered,
 * expired, or still open.
 *
 * `expired` belongs in the same ring as `accepted` and `declined` for the
 * reason `awaiting` already is — it's a real outcome, not a rounding error,
 * and leaving it out of the denominator is exactly what made the centre read
 * 84% on a period where only half of everything sent ever got an answer.
 */
async function BreakdownPanel({ params }: { params: Params }) {
  const ctx = await requireCompanyContext();
  const t = await getTranslations("reports");
  const period = periodFromParams(params);
  const display = pickFrom(params);

  const breakdown = await breakdownFor(
    period.from.toISOString(),
    period.to.toISOString(),
  );
  const format = await money();

  /**
   * The ring needs a quantity that adds up, and an average doesn't: three
   * averages are not parts of one whole, so a ring drawn from them would mean
   * nothing. In average mode the ring — and the percentage in its middle — stay
   * on the totals, while the figures beside it show the typical quote.
   */
  const ringBasis: DisplayAs = display === "average" ? "value" : display;
  const pick = (bucket: Bucket) => measure(bucket, ringBasis);
  const show = (bucket: Bucket) =>
    display === "count"
      ? formatNumber(bucket.count, ctx.company.formatLocale)
      : format(measure(bucket, display));

  /**
   * Accepted over all four, the same reasoning the reference panel already
   * applied to the original three: on its figures 50,212.11 of 407,375.72
   * shows as 12%, where accepted over answered alone would have read 16%.
   * `expired` is exactly one more thing the quote wasn't answered with.
   *
   * It also keeps the centre honest — the percentage is exactly the share of the
   * ring the accepted segment occupies, so the number and the drawing can't
   * disagree.
   */
  const everything =
    pick(breakdown.accepted) +
    pick(breakdown.awaiting) +
    pick(breakdown.declined) +
    pick(breakdown.expired);
  const rate = acceptanceRate(pick(breakdown.accepted), everything);

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>{t("breakdownTitle")}</CardTitle>
        <p className="text-xs text-muted-foreground">
          {display === "average" ? t("breakdownHintAverage") : t("breakdownHint")}
        </p>
        {breakdown.mixedCurrencies && display !== "count" ? (
          <p className="text-xs text-muted-foreground">
            {t("mixedCurrencies", { currency: ctx.company.currency })}
          </p>
        ) : null}
      </CardHeader>
      <CardContent>
        <StatusDonut
          rate={rate}
          rateLabel={`${rate}%`}
          slices={[
            {
              key: "accepted",
              label: t("accepted"),
              value: pick(breakdown.accepted),
              count: breakdown.accepted.count,
              formatted: show(breakdown.accepted),
            },
            {
              key: "awaiting",
              label: t("awaiting"),
              value: pick(breakdown.awaiting),
              count: breakdown.awaiting.count,
              formatted: show(breakdown.awaiting),
            },
            {
              key: "declined",
              label: t("declined"),
              value: pick(breakdown.declined),
              count: breakdown.declined.count,
              formatted: show(breakdown.declined),
            },
            {
              key: "expired",
              label: t("expired"),
              value: pick(breakdown.expired),
              count: breakdown.expired.count,
              formatted: show(breakdown.expired),
            },
          ]}
        />
      </CardContent>
    </Card>
  );
}

async function TrendPanel({ params }: { params: Params }) {
  const ctx = await requireCompanyContext();
  const t = await getTranslations("reports");
  const period = periodFromParams(params);
  const display = pickFrom(params);
  const rolling =
    Number(
      Array.isArray(params.rolling) ? params.rolling[0] : (params.rolling ?? 0),
    ) || 0;

  const series = await quoteSeries(ctx, period, display, rolling);

  // Chart components are client components and can't receive functions: they're
  // handed the parameters and build the formatter themselves.
  const format = {
    display,
    currency: ctx.company.currency,
    formatLocale: ctx.company.formatLocale,
  };

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>{t("trendTitle")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <TrendChart points={series} format={format} />
        {/* The accessible alternative to the chart. */}
        <SeriesTable points={series} format={format} />
      </CardContent>
    </Card>
  );
}

async function FunnelPanel({ params }: { params: Params }) {
  const ctx = await requireCompanyContext();
  const t = await getTranslations("reports");
  const funnel = await leadFunnel(ctx, periodFromParams(params));

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>{t("funnel.title")}</CardTitle>
        <p className="text-xs text-muted-foreground">{t("funnel.hint")}</p>
      </CardHeader>
      <CardContent>
        <FunnelChart funnel={funnel} />
      </CardContent>
    </Card>
  );
}

async function TimingPanel({ params }: { params: Params }) {
  const ctx = await requireCompanyContext();
  const t = await getTranslations("reports.timing");
  const timing = await decisionTiming(ctx, periodFromParams(params));

  const days = (value: number | null) =>
    value === null ? "—" : t("days", { days: value });

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <p className="text-xs text-muted-foreground">{t("hint")}</p>
      </CardHeader>
      <CardContent>
        <dl className="space-y-3 text-sm">
          <Line label={t("toDecision")} value={days(timing.medianToDecision)} />
          <Line label={t("waiting")} value={days(timing.medianWaiting)} />
          <Line
            label={t("stale", { days: timing.staleAfterDays })}
            value={String(timing.stale)}
          />
        </dl>
      </CardContent>
    </Card>
  );
}

async function RepPanel({ params }: { params: Params }) {
  const ctx = await requireCompanyContext();
  const t = await getTranslations("reports.reps");
  const rows = await repPerformance(ctx, periodFromParams(params));

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
      </CardHeader>
      <CardContent>
        <RepTable
          rows={rows}
          currency={ctx.company.currency}
          formatLocale={ctx.company.formatLocale}
        />
      </CardContent>
    </Card>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b pb-2 last:border-0 last:pb-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
