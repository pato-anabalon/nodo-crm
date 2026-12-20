import type { LucideIcon } from "lucide-react";
import { IntentLink } from "@/components/intent-link";
import { notFound } from "next/navigation";
import { CalendarDays, ClipboardList, Lock, FileText, Flag, FolderOpen, ListChecks, MapPin, MessageCircle, MessagesSquare, Paperclip } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { can, requireCompanyContext } from "@/lib/auth/session";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatQuoteNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { roleDisplayName } from "@/lib/auth/role-name";
import { getJob, jobActivity, jobScope, memberCandidates, tradesByUser } from "@/modules/jobs/service";
import {
  addJobMembersAction,
  deleteJobAction,
  finishJobAction,
  linkQuoteAction,
  removeJobMemberAction,
  reopenJobAction,
  searchLinkableQuotesAction,
  setFollowingAction,
  setJobDatesAction,
  setJobStatusAction,
  unlinkQuoteAction,
  updateJobAction,
} from "@/modules/jobs/actions";
import { dayKey } from "@/modules/jobs/schemas";
import { activityFileIds, activityHref, dateRange, dayIn, groupByDay } from "@/modules/jobs/timeline";
import { filesByIds, filesSummary } from "@/modules/jobs/files-service";
import { extensionOf, kindOfContentType } from "@nodo/core/jobs/files";
import { DocumentTile, FolderGlyph } from "@/modules/jobs/docs/document-tile";
import { latestPosts } from "@/modules/jobs/board/service";
import { boardPath } from "@nodo/core/jobs/boards";
import { todosSummary } from "@/modules/jobs/todos/service";
import { upcomingEvents } from "@/modules/jobs/schedule/service";
import { chatSummary } from "@/modules/jobs/chat/service";
import { chatExcerpt } from "@nodo/core/jobs/chat/text";
import { scheduleFormatters } from "@/modules/jobs/schedule/view";
import { postCategoryName } from "@/modules/jobs/categories";
import { personName } from "@/modules/jobs/avatars";
import { activityDescriber } from "@/modules/jobs/activity-feed";
import { PersonAvatar } from "@/modules/jobs/avatars";
import { JobPeople, type JobPerson } from "@/modules/jobs/job-people";
import {
  DeleteJobButton,
  EditJobButton,
  FinishJobButton,
  JobDatesButton,
  JobStatusSelect,
  LinkQuoteButton,
  ReopenJobButton,
  UnlinkQuoteButton,
} from "@/modules/jobs/job-controls";
import { isJobClosed, withoutWrites } from "@/modules/jobs/closing";
import { JobLocationCard, JobLocationView } from "@/modules/jobs/location-card";
import { addressMovedSincePin } from "@/modules/jobs/location";
import { clearJobLocationAction, placeJobFromAddressAction, saveJobLocationAction } from "@/modules/jobs/location-actions";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireCompanyContext();
  const job = can(ctx, "jobs.read") ? await getJob(ctx, id) : null;
  return { title: job?.name ?? "" };
}

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireCompanyContext();
  if (!can(session, "jobs.read")) notFound();

  const job = await getJob(session, id);
  if (!job) notFound();
  // A finished job is drawn with a read-only context, so nothing below offers what would be refused.
  const closed = isJobClosed(job.status);
  const ctx = closed ? withoutWrites(session) : session;

  const canMembers = can(ctx, "jobs.members");
  const canFiles = can(ctx, "files.read");
  const canBoard = can(ctx, "messages.read");
  const canConfidential = can(ctx, "confidential.read");
  const canTodos = can(ctx, "todos.read");
  const canSchedule = can(ctx, "schedule.read");
  const canChat = can(ctx, "chat.read");
  const canScope = can(ctx, "scope.read");
  const today = dayIn(new Date(), ctx.company.timezone);
  const [t, tCommon, tRoles, activity, candidates, trades, files, board, todos, schedule, chat, scope, confidential] = await Promise.all([
    getTranslations("jobs"),
    getTranslations("common"),
    getTranslations("roles"),
    jobActivity(ctx, job.id),
    canMembers ? memberCandidates(ctx, job.id) : Promise.resolve([]),
    tradesByUser(ctx, job.members.map((m) => m.userId)),
    canFiles ? filesSummary(ctx, job.id) : Promise.resolve(null),
    canBoard ? latestPosts(ctx, job.id, "TEAM") : Promise.resolve(null),
    canTodos ? todosSummary(ctx, job.id) : Promise.resolve(null),
    canSchedule ? upcomingEvents(ctx, job.id, today) : Promise.resolve(null),
    canChat ? chatSummary(ctx, job.id) : Promise.resolve(null),
    canScope ? jobScope(ctx, job.id) : Promise.resolve([]),
    canConfidential ? latestPosts(ctx, job.id, "CONFIDENTIAL") : Promise.resolve(null),
  ]);
  const [describe, mentionedFiles] = await Promise.all([
    activityDescriber(ctx, activity),
    // The photos a batch line shows; one deleted since simply drops out.
    filesByIds(ctx, activity.flatMap((row) => activityFileIds(row.params))),
  ]);
  const thumbnails = new Map(
    mentionedFiles.filter((file) => file.thumbnailUrl).map((file) => [file.id, file.thumbnailUrl as string]),
  );
  const photosOf = (row: { params: unknown }) =>
    activityFileIds(row.params)
      .flatMap((fileId) => thumbnails.get(fileId) ?? [])
      .slice(0, 6);

  const hrefOf = (row: (typeof activity)[number]) => activityHref(job.id, row.type, row.params);

  const { formatLocale, timezone } = ctx.company;
  const scheduleFormat = scheduleFormatters(formatLocale, timezone);
  const formatDay = (day: string) => formatDate(new Date(`${day}T00:00:00Z`), formatLocale, "UTC");
  const tDates = (key: string, values?: Record<string, string | number>) => t(key, values);
  const datesLabel = dateRange(dayKey(job.startsOn), dayKey(job.endsOn), tDates, formatDay);
  const time = new Intl.DateTimeFormat(formatLocale, { timeStyle: "short", timeZone: timezone });
  const heading = new Intl.DateTimeFormat(formatLocale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  const members: JobPerson[] = job.members.map((m) => {
    const extra = trades.get(m.userId);
    return {
      ...m.user,
      roleName: extra ? roleDisplayName(extra.role, tRoles) : "",
      trades: extra?.trades ?? [],
    };
  });
  const me = job.members.find((m) => m.userId === ctx.user.id);

  const reference = job.quote ? formatQuoteNumber(ctx.company.quotePrefix, job.quote.number) : null;
  const jobId = job.id;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        {/* The kit's page header: the title, the path under it — which is also
            the way back — and then what the job is. */}
        <div className="min-w-0">
          <div className="min-w-0 space-y-2">
            <div className="space-y-1">
              <h1 className="text-title-2">{job.name}</h1>
              <Breadcrumbs label={tCommon("breadcrumbs")} items={[{ label: t("title"), href: "/jobs" }, { label: job.name }]} />
            </div>
            {job.description ? (
              <p className="whitespace-pre-line text-sm text-muted-foreground">{job.description}</p>
            ) : null}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              {can(ctx, "jobs.update") ? (
                <JobStatusSelect action={setJobStatusAction.bind(null, jobId)} status={job.status} />
              ) : (
                <span>{t(`status.${job.status}`)}</span>
              )}
              {can(ctx, "jobs.dates") ? (
                <JobDatesButton
                  action={setJobDatesAction.bind(null, jobId)}
                  defaults={{ startsOn: dayKey(job.startsOn), endsOn: dayKey(job.endsOn) }}
                  label={datesLabel}
                />
              ) : (
                <span>{datesLabel}</span>
              )}
              {job.address ? (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-4" />
                  {job.address}
                </span>
              ) : null}
              {/* The way back to the quote is only for whoever can open quotes;
                  the figures on it stay behind `quotes.read.amounts` as ever. */}
              {job.quote && reference && can(ctx, "quotes.read") ? (
                <span className="inline-flex items-center gap-1">
                  <IntentLink href={`/quotes/${job.quote.id}`} className="inline-flex items-center gap-1 hover:underline">
                    <FileText className="size-4" />
                    {t("fromQuote", { reference })}
                  </IntentLink>
                  {can(ctx, "jobs.update") ? (
                    <UnlinkQuoteButton
                      reference={reference}
                      onUnlink={async () => {
                        "use server";
                        return unlinkQuoteAction(jobId);
                      }}
                    />
                  ) : null}
                </span>
              ) : null}
              {/* A job made on its own can be tied to an accepted quote afterwards —
                  one brought in from Quotient, whose work starts now. */}
              {!job.quote && can(ctx, "jobs.update") && can(ctx, "quotes.read") ? (
                <LinkQuoteButton
                  action={linkQuoteAction.bind(null, jobId)}
                  search={searchLinkableQuotesAction.bind(null, jobId)}
                />
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {!closed && can(ctx, "jobs.finish") ? (
            <FinishJobButton
              name={job.name}
              onFinish={async () => {
                "use server";
                return finishJobAction(jobId);
              }}
            />
          ) : null}
          {closed && can(ctx, "jobs.reopen") ? (
            <ReopenJobButton
              name={job.name}
              onReopen={async () => {
                "use server";
                return reopenJobAction(jobId);
              }}
            />
          ) : null}
          {can(ctx, "jobs.update") ? (
            <EditJobButton
              action={updateJobAction.bind(null, jobId)}
              defaults={{ name: job.name, description: job.description, address: job.address, color: job.color }}
            />
          ) : null}
          {can(ctx, "jobs.delete") ? (
            <DeleteJobButton
              name={job.name}
              onDelete={async () => {
                "use server";
                await deleteJobAction(jobId);
              }}
            />
          ) : null}
        </div>
      </div>

      {closed ? (
        <div role="status" className="flex items-start gap-3 rounded-2xl border bg-panel p-4 text-sm">
          <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <p>
            {job.closedAt
              ? t("closed.bannerBy", {
                  name: job.closedBy?.name ?? job.closedBy?.email ?? t("closed.someone"),
                  date: formatDate(job.closedAt, ctx.company.formatLocale, ctx.company.timezone),
                })
              : t("closed.banner")}
          </p>
        </div>
      ) : null}

      <JobPeople
        members={members}
        candidates={candidates.map((c) => ({ ...c, roleName: roleDisplayName(c.role, tRoles) }))}
        currentUserId={ctx.user.id}
        following={me ? me.following : null}
        canManage={canMembers}
        onAdd={addJobMembersAction.bind(null, jobId)}
        onRemove={async (userId) => {
          "use server";
          return removeJobMemberAction(jobId, userId);
        }}
        onFollow={async (following) => {
          "use server";
          return setFollowingAction(jobId, following);
        }}
      />

      {/* Where the clock measures punches against; placed by whoever edits the job, and shown to everybody
          else once it has a place — the way to the site. */}
      {can(ctx, "jobs.update") ? (
        <JobLocationCard
          location={{
            point: job.latitude !== null && job.longitude !== null ? { latitude: job.latitude, longitude: job.longitude } : null,
            source: job.locationSource,
            radiusM: job.geofenceRadiusM,
            addressMoved: addressMovedSincePin(job),
          }}
          hasAddress={Boolean(job.address?.trim())}
          save={saveJobLocationAction.bind(null, jobId)}
          placeFromAddress={async () => {
            "use server";
            return placeJobFromAddressAction(jobId);
          }}
          clear={async () => {
            "use server";
            return clearJobLocationAction(jobId);
          }}
        />
      ) : job.latitude !== null && job.longitude !== null ? (
        <JobLocationView point={{ latitude: job.latitude, longitude: job.longitude }} radiusM={job.geofenceRadiusM} />
      ) : null}

      {/* With nothing quoted it still shows to whoever may write the first line. */}
      {canScope && (scope.length > 0 || can(ctx, "scope.update")) ? (
        <IntentLink
          href={`/jobs/${jobId}/scope`}
          className={TOOL_CARD}
        >
          <span className="flex items-center gap-3 text-callout font-semibold">
            <ToolIcon icon={ClipboardList} />
            {t("scope.title")}
            <span className="ml-auto text-xs font-normal text-muted-foreground">{t("scope.count", { count: scope.length })}</span>
          </span>
          {scope.length === 0 ? <span className="text-sm italic text-muted-foreground">{t("scope.cardEmpty")}</span> : null}
          <ul className="space-y-1 text-sm">
            {scope.slice(0, 4).map((item) => (
              <li key={item.id} className="truncate">
                {item.title}
              </li>
            ))}
            {scope.length > 4 ? <li className="text-muted-foreground">…</li> : null}
          </ul>
        </IntentLink>
      ) : null}

      {board || todos || schedule || chat || files || confidential ? (
        <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {board ? (
            <BoardCard
              href={boardPath(jobId, "TEAM")}
              icon={MessagesSquare}
              title={t("board.title")}
              empty={t("board.cardEmpty")}
              summary={board}
              t={t}
            />
          ) : null}
          {todos ? (
            <IntentLink
              href={`/jobs/${jobId}/todos`}
              className={TOOL_CARD}
            >
              <span className="flex items-center gap-3 text-callout font-semibold">
                <ToolIcon icon={ListChecks} />
                {t("todos.title")}
                <span className="ml-auto text-xs font-normal text-muted-foreground">
                  {t("todos.openCount", { count: todos.open })}
                </span>
              </span>
              {todos.lists.length > 0 ? (
                <ul className="space-y-2.5">
                  {todos.lists.map((list) => (
                    <li key={list.id} className="min-w-0 space-y-1 text-sm">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate font-medium">{list.name}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {t("todos.progress", { done: list.done, total: list.total })}
                        </span>
                      </span>
                      <span className="block h-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                        <span
                          className="block h-full rounded-full bg-primary"
                          style={{ width: list.total > 0 ? `${Math.round((list.done / list.total) * 100)}%` : "0%" }}
                        />
                      </span>
                    </li>
                  ))}
                  {todos.listCount > todos.lists.length ? (
                    <li className="text-xs text-muted-foreground">
                      {t("todos.moreLists", { count: todos.listCount - todos.lists.length })}
                    </li>
                  ) : null}
                </ul>
              ) : (
                <span className="text-sm italic text-muted-foreground">{t("todos.cardEmpty")}</span>
              )}
            </IntentLink>
          ) : null}
          {schedule ? (
            <IntentLink
              href={`/jobs/${jobId}/schedule`}
              className={TOOL_CARD}
            >
              <span className="flex items-center gap-3 text-callout font-semibold">
                <ToolIcon icon={CalendarDays} />
                {t("schedule.title")}
                <span className="ml-auto text-xs font-normal text-muted-foreground">
                  {t("schedule.upcomingCount", { count: schedule.count })}
                </span>
              </span>
              {schedule.events.length > 0 ? (
                <ul className="space-y-2">
                  {schedule.events.map((event) => (
                    <li key={event.id} className="flex min-w-0 items-start gap-2 text-sm">
                      {event.isMilestone ? <Flag className="mt-0.5 size-3.5 shrink-0 text-warning" /> : null}
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{event.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {scheduleFormat.day(dayKey(event.startsOn)!)}
                          {!event.allDay && event.startsAt ? `, ${scheduleFormat.time(event.startsAt)}` : null}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-sm italic text-muted-foreground">{t("schedule.cardEmpty")}</span>
              )}
            </IntentLink>
          ) : null}
          {chat ? (
            <IntentLink
              href={`/jobs/${jobId}/chat`}
              className={TOOL_CARD}
            >
              <span className="flex items-center gap-3 text-callout font-semibold">
                <ToolIcon icon={MessageCircle} />
                {t("chat.title")}
                <span className="ml-auto text-xs font-normal text-muted-foreground">
                  {t("chat.count", { count: chat.count })}
                </span>
              </span>
              {chat.latest.length > 0 ? (
                <ul className="space-y-2">
                  {chat.latest.map((message) => (
                    <li key={message.id} className="flex min-w-0 items-start gap-2 text-sm">
                      {message.author ? <PersonAvatar person={message.author} size="sm" /> : null}
                      <span className="min-w-0">
                        <span className="block truncate text-xs text-muted-foreground">
                          {message.author ? personName(message.author) : t("chat.someone")}
                        </span>
                        <span className="flex min-w-0 items-center gap-1">
                          {message._count.files > 0 ? <Paperclip className="size-3.5 shrink-0 text-muted-foreground" /> : null}
                          <span className="truncate">
                            {message.body
                              ? chatExcerpt(message.body, 80)
                              : t("chat.attachmentsOnly", { count: message._count.files })}
                          </span>
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-sm italic text-muted-foreground">{t("chat.cardEmpty")}</span>
              )}
            </IntentLink>
          ) : null}
          {files ? (
            <IntentLink
              href={`/jobs/${jobId}/files`}
              className={TOOL_CARD}
            >
              <span className="flex items-center gap-3 text-callout font-semibold">
                <ToolIcon icon={FolderOpen} />
                {t("files.title")}
                <span className="ml-auto text-xs font-normal text-muted-foreground">
                  {t("files.count", { count: files.count })}
                  {files.folderCount > 0 ? ` · ${t("files.folderCount", { count: files.folderCount })}` : ""}
                </span>
              </span>
              {files.folders.length + files.files.length > 0 ? (
                <span className="grid grid-cols-3 gap-1.5">
                  {files.folders.map((folder) => (
                    <span
                      key={folder.id}
                      className="flex aspect-square w-full flex-col items-center justify-center gap-1 overflow-hidden rounded bg-muted/60 p-1.5"
                    >
                      <FolderGlyph className="size-8" />
                      <span className="w-full truncate text-center text-xs font-medium">{folder.name}</span>
                    </span>
                  ))}
                  {files.files.map((file) => {
                    const kind = kindOfContentType(file.contentType);
                    return (
                      <span key={file.id} className="aspect-square w-full overflow-hidden rounded">
                        {file.thumbnailUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element -- a small copy made at upload.
                          <img
                            src={file.thumbnailUrl}
                            alt=""
                            loading="lazy"
                            className={cn("size-full object-cover", kind === "pdf" && "object-top")}
                          />
                        ) : (
                          <DocumentTile kind={kind} extension={extensionOf(file.name)} />
                        )}
                      </span>
                    );
                  })}
                </span>
              ) : (
                <span className="text-sm italic text-muted-foreground">{t("files.cardEmpty")}</span>
              )}
            </IntentLink>
          ) : null}
          {confidential ? (
            <BoardCard
              href={boardPath(jobId, "CONFIDENTIAL")}
              icon={Lock}
              title={t("board.confidential.title")}
              empty={t("board.confidential.cardEmpty")}
              summary={confidential}
              t={t}
            />
          ) : null}
        </section>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{t("timeline.title")}</CardTitle>
        </CardHeader>
        <CardContent>
        {activity.length === 0 ? (
          <p className="text-sm italic text-muted-foreground">{t("timeline.empty")}</p>
        ) : (
          <ol className="space-y-6">
            {groupByDay(activity, timezone).map((day) => (
              <li key={day.day} className="space-y-3">
                {day.quietBefore > 0 ? (
                  <p className="text-xs text-muted-foreground">{t("timeline.quiet", { days: day.quietBefore })}</p>
                ) : null}
                <div className="flex items-center gap-3">
                  <span className="rounded-md bg-muted px-2 py-1 text-label text-secondary-foreground">
                    {heading.format(new Date(`${day.day}T12:00:00Z`))}
                  </span>
                  <span className="h-px flex-1 bg-border" />
                </div>
                <ul className="space-y-3 border-l pl-4 sm:ml-2">
                  {day.entries.map((row) => (
                    <li key={row.id} className="flex items-start gap-3 text-sm">
                      <span className="w-16 shrink-0 pt-1 text-xs text-muted-foreground">{time.format(row.createdAt)}</span>
                      {row.actor ? <PersonAvatar person={row.actor} size="sm" /> : null}
                      <div className="min-w-0 space-y-2 pt-0.5">
                        <p className="font-medium">
                          {hrefOf(row) ? (
                            <IntentLink href={hrefOf(row)!} className="hover:underline">
                              {describe(row)}
                            </IntentLink>
                          ) : (
                            describe(row)
                          )}
                        </p>
                        {photosOf(row).length > 0 ? (
                          <IntentLink href={`/jobs/${jobId}/files`} className="flex flex-wrap gap-1.5">
                            {photosOf(row).map((src) => (
                              // eslint-disable-next-line @next/next/no-img-element -- a small copy made at upload.
                              <img key={src} src={src} alt="" loading="lazy" className="size-16 rounded-lg object-cover" />
                            ))}
                          </IntentLink>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
        </CardContent>
      </Card>
    </div>
  );
}

/** The kit's card, as a door to one of the job's tools: it lifts under the pointer. */
const TOOL_CARD =
  "group flex flex-col gap-4 rounded-2xl border border-muted bg-card p-5 shadow-card transition-shadow hover:shadow-raised dark:border-border";

/** The tool's icon in a chip of the company's colour, as the overview draws its figures. */
function ToolIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-[var(--brand-ink)]">
      <Icon className="size-[18px]" />
    </span>
  );
}

/** A board's card on the job: its latest posts, the same for both boards. */
function BoardCard({
  href,
  icon,
  title,
  empty,
  summary,
  t,
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  empty: string;
  summary: Awaited<ReturnType<typeof latestPosts>>;
  t: Awaited<ReturnType<typeof getTranslations<"jobs">>>;
}) {
  return (
    <IntentLink
      href={href}
      className={TOOL_CARD}
    >
      <span className="flex items-center gap-3 text-callout font-semibold">
        <ToolIcon icon={icon} />
        {title}
        <span className="ml-auto text-xs font-normal text-muted-foreground">
          {t("board.count", { count: summary.count })}
        </span>
      </span>
      {summary.posts.length > 0 ? (
        <ul className="space-y-2">
          {summary.posts.map((post) => (
            <li key={post.id} className="min-w-0 text-sm">
              <span className="block truncate font-medium">
                {post.category ? `${post.category.emoji} ` : null}
                {post.title}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {post.author ? personName(post.author) : t("board.someone")}
                {post.category ? ` · ${postCategoryName(post.category, (key) => t(`board.${key}`))}` : null}
                {post._count.comments > 0 ? ` · ${t("board.commentCount", { count: post._count.comments })}` : null}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <span className="text-sm italic text-muted-foreground">{empty}</span>
      )}
    </IntentLink>
  );
}
