import Link from "next/link";
import { notFound } from "next/navigation";
import { FilePlus2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { can, requireCompanyContext } from "@/lib/auth/session";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { getLead, listSourceOptions } from "@/modules/leads/service";
import { listCompanyMembers } from "@/modules/team/service";
import { LeadForm } from "@/modules/leads/lead-form";
import { searchContactsAction } from "@/modules/contacts/actions";
import { LeadNoteForm } from "@/modules/leads/lead-notes";
import { LeadScheduleForm, LeadScheduledActions } from "@/modules/leads/lead-schedule";
import { tasksFor } from "@/modules/tasks/service";
import { deleteTaskAction, setTaskDoneAction } from "@/modules/tasks/actions";
import { formatDateTime } from "@/lib/format";
import { LeadActionsBar } from "@/modules/leads/lead-actions-bar";
import { LeadActivityLog } from "@/modules/leads/lead-activity-log";
import { LeadSubmissionPanel } from "@/modules/leads/lead-submission";
import { LeadAttachmentsPanel } from "@/modules/leads/lead-attachments";
import { LeadFilesManager } from "@/modules/leads/lead-files-manager";
import { deleteLeadFileAction, prepareLeadFileUploadAction, registerLeadFileAction } from "@/modules/leads/file-actions";
import { LeadAccessLogList } from "@/modules/leads/lead-access-log";
import { listLeadAccessLog, recordLeadView } from "@/modules/leads/access-log";
import {
  addLeadNoteAction,
  assignLeadAction,
  discardLeadAction,
  restoreLeadAction,
  scheduleLeadActionAction,
  updateLeadAction,
} from "@/modules/leads/actions";
import { leadStatusVariant } from "@/modules/leads/constants";
import { QUOTE_STATUS_SOFT_CLASS } from "@/modules/quotes/constants";
import { JobCompletedMark, isJobCompleted } from "@/modules/quotes/job-completed-mark";
import { formatMoney, formatQuoteNumber } from "@/lib/format";

export default async function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireCompanyContext();
  const [t, tQuotes, tCommon] = await Promise.all([
    getTranslations("leads"),
    getTranslations("quotes"),
    getTranslations("common"),
  ]);

  if (!can(ctx, "leads.read")) notFound();

  const lead = await getLead(ctx, id);
  if (!lead) notFound();

  // Written before the list is read so the visit shows in it. Reloads and the
  // revalidation after every action fall inside the 30-minute window and
  // write nothing.
  await recordLeadView(ctx, lead.id);
  const accessLog = await listLeadAccessLog(ctx, lead.id);

  // Two kinds of file share the table: what a web form sent (shown with the
  // submission it came with) and what the team attached by hand.
  const heldFiles = lead.attachments.filter((a) => a.uploadedById !== null && a.url);
  const formFiles = lead.attachments.filter((a) => a.uploadedById === null);

  const discarded = lead.discardedAt !== null;
  const canEdit = can(ctx, "leads.update") && !discarded;
  const canSeeJobs = can(ctx, "jobs.read");
  const canAssign = can(ctx, "leads.assign");
  const members = canAssign ? await listCompanyMembers(ctx) : [];
  const sourceOptions = canEdit ? await listSourceOptions(ctx) : [];

  const updateAction = updateLeadAction.bind(null, lead.id);
  const noteAction = addLeadNoteAction.bind(null, lead.id);
  const scheduleAction = scheduleLeadActionAction.bind(null, lead.id);

  const now = new Date();
  const scheduled = (await tasksFor(ctx, { leadId: lead.id })).map((task) => ({
    id: task.id,
    title: task.title,
    dueLabel: task.dueAt ? formatDateTime(task.dueAt, ctx.company.formatLocale, ctx.company.timezone) : "",
    overdue: task.dueAt ? task.dueAt <= now : false,
    assignee: task.assignee?.name ?? task.assignee?.email ?? null,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        {/* The kit's page header, as on a quote: the title with its state
            beside it, the path under it — which is also the way back. */}
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-title-2">{lead.title}</h1>
            {discarded ? (
              <Badge variant="danger">{t("discarded")}</Badge>
            ) : (
              <Badge variant={leadStatusVariant(lead.status)}>{t(`status.${lead.status}`)}</Badge>
            )}
          </div>
          <Breadcrumbs
            label={tCommon("breadcrumbs")}
            items={[{ label: t("title"), href: "/leads" }, { label: lead.title }]}
          />
          <p className="text-sm text-muted-foreground">
            {t(`source.${lead.source}`)}
            {lead.sourceDetail ? ` · ${lead.sourceDetail}` : ""}
            {lead.companyName ? ` · ${lead.companyName}` : ""}
            {" · "}
            {t("columns.owner")}:{" "}
            <span className="text-foreground">{lead.owner?.name ?? lead.owner?.email ?? tCommon("unassigned")}</span>
          </p>
          {discarded && lead.discardedBy ? (
            <p className="text-xs text-muted-foreground">
              {t("discardedBy", {
                name: lead.discardedBy.name ?? lead.discardedBy.email,
              })}
              {lead.discardReason ? ` — ${lead.discardReason}` : ""}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LeadActionsBar
            ownerId={lead.ownerId}
            discarded={discarded}
            members={members}
            canAssign={canAssign}
            canDiscard={can(ctx, "leads.update")}
            onAssign={async (ownerId) => {
              "use server";
              return assignLeadAction(lead.id, ownerId);
            }}
            onDiscard={async (formData) => {
              "use server";
              return discardLeadAction(lead.id, {}, formData);
            }}
            onRestore={async () => {
              "use server";
              return restoreLeadAction(lead.id);
            }}
          />

          {can(ctx, "quotes.create") && !discarded ? (
            <Button asChild>
              <Link href={`/quotes/new?leadId=${lead.id}`}>
                <FilePlus2 className="size-4" />
                {t("actions.convert")}
              </Link>
            </Button>
          ) : null}
        </div>
      </div>

      <Tabs defaultValue={lead.submission ? "submission" : canEdit ? "detail" : "log"}>
        <TabsList>
          {lead.submission ? (
            <TabsTrigger value="submission">{t("submission.title")}</TabsTrigger>
          ) : null}
          {canEdit ? <TabsTrigger value="detail">{t("tabs.detail")}</TabsTrigger> : null}
          <TabsTrigger value="log">{t("tabs.log")}</TabsTrigger>
          <TabsTrigger value="files">{t("tabs.files", { count: heldFiles.length })}</TabsTrigger>
          <TabsTrigger value="quotes">
            {t("tabs.quotes", { count: lead.quotes.length })}
          </TabsTrigger>
        </TabsList>

        {lead.submission ? (
          <TabsContent value="submission" className="mt-6 space-y-6">
            <LeadSubmissionPanel
              submission={lead.submission}
              formatLocale={ctx.company.formatLocale}
              timezone={ctx.company.timezone}
            />
            <LeadAttachmentsPanel
              attachments={formFiles}
              formatLocale={ctx.company.formatLocale}
            />
          </TabsContent>
        ) : null}

        {canEdit ? (
          <TabsContent value="detail" className="mt-6">
            <LeadForm
              action={updateAction}
              members={members}
              canAssign={canAssign}
              submitLabel={tCommon("saveChanges")}
              currency={ctx.company.currency}
              searchContacts={searchContactsAction}
              sourceOptions={sourceOptions}
              defaults={{
                title: lead.title,
                description: lead.description,
                status: lead.status,
                source: lead.source,
                sourceDetail: lead.sourceDetail,
                score: lead.score,
                estimatedValue: lead.estimatedValue ? Number(lead.estimatedValue) : null,
                contactName: lead.contactName,
                contactEmail: lead.contactEmail,
                contactPhone: lead.contactPhone,
                companyName: lead.companyName,
                contactId: lead.contactId,
                contactLabel: lead.contact
                  ? [lead.contact.firstName, lead.contact.lastName].filter(Boolean).join(" ")
                  : null,
                ownerId: lead.ownerId,
                lostReason: lead.lostReason,
              }}
            />
          </TabsContent>
        ) : null}

        <TabsContent value="log" className="mt-6 space-y-6">
          {canEdit ? (
            <Card>
              <CardHeader>
                <CardTitle>{t("notes.title")}</CardTitle>
              </CardHeader>
              <CardContent>
                <LeadNoteForm action={noteAction} />
              </CardContent>
            </Card>
          ) : null}

          {canEdit || scheduled.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>{t("schedule.title")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <LeadScheduledActions
                  rows={scheduled}
                  completeAction={setTaskDoneAction}
                  deleteAction={deleteTaskAction}
                />
                {canEdit ? (
                  <LeadScheduleForm
                    action={scheduleAction}
                    members={members}
                    currentUserId={ctx.user.id}
                  />
                ) : null}
              </CardContent>
            </Card>
          ) : null}

          <LeadActivityLog
            activities={lead.activities}
            formatLocale={ctx.company.formatLocale}
            timezone={ctx.company.timezone}
          />

          <LeadAccessLogList
            entries={accessLog}
            formatLocale={ctx.company.formatLocale}
            timezone={ctx.company.timezone}
          />
        </TabsContent>

        <TabsContent value="files" className="mt-6">
          <LeadFilesManager
            leadId={lead.id}
            files={heldFiles.map((file) => ({
              id: file.id,
              name: file.name,
              url: file.url!,
              size: file.size ?? 0,
              contentType: file.contentType ?? "application/octet-stream",
            }))}
            canManage={canEdit}
            formatLocale={ctx.company.formatLocale}
            actions={{
              prepare: prepareLeadFileUploadAction,
              register: registerLeadFileAction,
              remove: deleteLeadFileAction,
            }}
          />
        </TabsContent>

        <TabsContent value="quotes" className="mt-6">
          {lead.quotes.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noQuotes")}</p>
          ) : (
            <Card className="gap-0 overflow-hidden py-0">
              <ul className="divide-y">
                {lead.quotes.map((quote) => (
                  <li key={quote.id}>
                    <Link
                      href={`/quotes/${quote.id}`}
                      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-6 py-4 transition-colors hover:bg-panel"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{quote.title}</p>
                        <p className="text-xs font-medium text-[var(--brand-ink)]">
                          {formatQuoteNumber(ctx.company.quotePrefix, quote.number)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className={QUOTE_STATUS_SOFT_CLASS[quote.status]}>
                          {tQuotes(`status.${quote.status}`)}
                        </Badge>
                        {isJobCompleted(quote, canSeeJobs) ? (
                          <JobCompletedMark label={tQuotes("jobCompleted")} />
                        ) : null}
                        <span className="font-semibold tabular-nums">
                          {formatMoney(Number(quote.total), quote.currency, ctx.company.formatLocale)}
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
