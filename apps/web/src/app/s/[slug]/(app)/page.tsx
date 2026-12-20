import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { can, requireCompanyContext } from "@/lib/auth/session";
import { roleDisplayName } from "@/lib/auth/role-name";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CircleDollarSign, Trophy, Users, XCircle, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { leadPipelineSummary } from "@/modules/leads/service";
import { listQuotes, recentQuotesByStatus } from "@/modules/quotes/service";
import { LEAD_PIPELINE, isClosedStatus } from "@/modules/leads/constants";
import { QUOTE_STATUS_SOFT_CLASS } from "@/modules/quotes/constants";
import { JobCompletedMark, isJobCompleted } from "@/modules/quotes/job-completed-mark";
import { HiddenAmount } from "@/modules/quotes/hidden-amount";
import { QuoteStatus } from "@/generated/prisma/enums";
import { formatMoney, formatQuoteNumber } from "@/lib/format";

export async function generateMetadata() {
  const t = await getTranslations("dashboard");
  return { title: t("title") };
}

/** A row's worth of what every quote panel below shows, pre-translated. */
type QuoteRow = {
  id: string;
  title: string;
  reference: string;
  statusLabel: string;
  statusClass: string;
  jobCompletedLabel: string | null;
  amount: React.ReactNode;
};

export default async function DashboardPage() {
  const ctx = await requireCompanyContext();
  // The overview is about leads and quotes. Somebody whose work is the jobs
  // themselves — a worker, a collaborator — lands where their work is rather
  // than on a page with nothing on it.
  if (!can(ctx, "leads.read") && can(ctx, "jobs.read")) redirect("/jobs");
  const [t, tLeads, tQuotes, tRoles] = await Promise.all([
    getTranslations("dashboard"),
    getTranslations("leads"),
    getTranslations("quotes"),
    getTranslations("roles"),
  ]);

  const showFunnel = can(ctx, "leads.read");
  const showQuotes = can(ctx, "quotes.read");
  const canSeeAmounts = can(ctx, "quotes.read.amounts");
  const canSeeJobs = can(ctx, "jobs.read");

  const [pipeline, recentQuotes, lastSent, lastAccepted] = await Promise.all([
    showFunnel ? leadPipelineSummary(ctx) : Promise.resolve([]),
    showQuotes
      ? listQuotes(ctx, { page: 1, section: "all" }).then((r) => r.items.slice(0, 5))
      : Promise.resolve([]),
    showQuotes ? recentQuotesByStatus(ctx, QuoteStatus.SENT, "sentAt") : Promise.resolve([]),
    showQuotes
      ? recentQuotesByStatus(ctx, QuoteStatus.ACCEPTED, "decidedAt")
      : Promise.resolve([]),
  ]);

  const toRows = (
    quotes: Array<{
      id: string;
      title: string;
      number: number;
      status: QuoteStatus;
      total: unknown;
      currency: string;
      job?: { status: string } | null;
    }>,
  ): QuoteRow[] =>
    quotes.map((quote) => ({
      id: quote.id,
      title: quote.title,
      reference: formatQuoteNumber(ctx.company.quotePrefix, quote.number),
      statusLabel: tQuotes(`status.${quote.status}`),
      statusClass: QUOTE_STATUS_SOFT_CLASS[quote.status],
      jobCompletedLabel: isJobCompleted(quote, canSeeJobs) ? tQuotes("jobCompleted") : null,
      amount: canSeeAmounts ? (
        formatMoney(Number(quote.total), quote.currency, ctx.company.formatLocale)
      ) : (
        <HiddenAmount />
      ),
    }));

  const byStatus = new Map(pipeline.map((row) => [row.status, row]));
  const open = pipeline.filter((row) => !isClosedStatus(row.status));
  const openValue = open.reduce((acc, row) => acc + row.value, 0);
  const openCount = open.reduce((acc, row) => acc + row.count, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-title-2">
          {t("greeting", { name: ctx.user.name ?? ctx.user.email })}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("companyAndRole", {
            company: ctx.company.name,
            role: roleDisplayName(ctx.role, tRoles),
          })}
        </p>
      </div>

      {/* One card cut into cells, the kit's statistics strip: four figures
          read as one glance at the pipeline rather than four separate things. */}
      {showFunnel ? (
        <Card className="py-0">
          <div className="grid grid-cols-2 lg:grid-cols-4 [&>*]:border-border max-lg:[&>*:nth-child(-n+2)]:border-b lg:[&>*:not(:first-child)]:border-l max-lg:[&>*:nth-child(odd)]:border-r">
            <Metric icon={Users} label={t("openOpportunities")} value={String(openCount)} />
            <Metric
              icon={CircleDollarSign}
              label={t("pipelineValue")}
              value={formatMoney(openValue, ctx.company.currency, ctx.company.formatLocale)}
            />
            <Metric
              icon={Trophy}
              tone="success"
              label={t("won")}
              value={String(byStatus.get("WON")?.count ?? 0)}
            />
            <Metric
              icon={XCircle}
              tone="danger"
              label={t("lost")}
              value={String(byStatus.get("LOST")?.count ?? 0)}
            />
          </div>
        </Card>
      ) : null}

      {/* Funnel and latest quotes read as one pair of questions — what's
          moving, and what moved most recently — so they sit in the same row
          at the same height rather than one stacked above the other. */}
      {showFunnel || showQuotes ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {showFunnel ? (
            <Card className="h-full">
              <CardHeader>
                <CardTitle>{t("funnel")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {LEAD_PIPELINE.map((status) => {
                  const count = byStatus.get(status)?.count ?? 0;
                  const share = openCount > 0 ? Math.round((count / openCount) * 100) : 0;

                  return (
                    <div key={status} className="flex items-center gap-3 text-sm">
                      <span className="w-28 shrink-0 text-muted-foreground">
                        {tLeads(`status.${status}`)}
                      </span>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${Math.min(100, share)}%` }}
                        />
                      </div>
                      <span className="w-8 text-right tabular-nums">{count}</span>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          ) : null}

          {showQuotes ? (
            <QuoteListCard
              title={t("latestQuotes")}
              emptyLabel={t("noQuotesYet")}
              rows={toRows(recentQuotes)}
            />
          ) : null}
        </div>
      ) : null}

      {showQuotes ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <QuoteListCard
            title={t("lastSent")}
            emptyLabel={t("noneSentYet")}
            rows={toRows(lastSent)}
          />
          <QuoteListCard
            title={t("lastAccepted")}
            emptyLabel={t("noneAcceptedYet")}
            rows={toRows(lastAccepted)}
          />
        </div>
      ) : null}
    </div>
  );
}

/**
 * A cell of the statistics strip. The chip carries the company's colour for
 * the pipeline itself; won and lost take the fixed tones, because green and
 * red mustn't change meaning with a company's brand.
 */
function Metric({
  icon: Icon,
  label,
  value,
  tone = "brand",
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  tone?: "brand" | "success" | "danger";
}) {
  return (
    <div className="flex min-w-0 items-center gap-4 p-4 sm:p-6">
      <span
        className={cn(
          "hidden size-11 shrink-0 items-center justify-center rounded-xl sm:flex",
          tone === "brand" && "bg-primary/10 text-[var(--brand-ink)]",
          tone === "success" && "bg-success-soft text-success",
          tone === "danger" && "bg-danger-soft text-danger",
        )}
      >
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm text-muted-foreground">{label}</p>
        <p className="mt-1 truncate text-title-2 tabular-nums">{value}</p>
      </div>
    </div>
  );
}

/**
 * The format `latestQuotes`, `lastSent` and `lastAccepted` all share: the
 * kit's "Recent Deals" — rows on the card itself, divided by a line, the
 * subject in semibold with its reference under it and the status as a soft
 * badge at the end.
 */
function QuoteListCard({
  title,
  emptyLabel,
  rows,
}: {
  title: string;
  emptyLabel: string;
  rows: QuoteRow[];
}) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground italic">{emptyLabel}</p>
        ) : (
          <ul className="-my-2 divide-y">
            {rows.map((row) => (
              <li key={row.id}>
                <Link
                  href={`/quotes/${row.id}`}
                  className="-mx-3 flex items-center justify-between gap-3 rounded-lg px-3 py-3 text-sm transition-colors hover:bg-muted/60"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{row.title}</p>
                    <p className="text-caption text-[var(--brand-ink)]">{row.reference}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <Badge variant="outline" className={row.statusClass}>
                      {row.statusLabel}
                    </Badge>
                    {row.jobCompletedLabel ? <JobCompletedMark label={row.jobCompletedLabel} /> : null}
                    <span className="text-right tabular-nums">{row.amount}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
