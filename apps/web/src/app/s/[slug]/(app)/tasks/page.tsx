import { getTranslations } from "next-intl/server";
import { can, requireCompanyContext } from "@/lib/auth/session";
import { LinkTabs } from "@/components/ui/link-tabs";
import { formatDate, formatQuoteNumber } from "@/lib/format";
import { listCompanyMembers } from "@/modules/team/service";
import { contactDisplayName } from "@/modules/contacts/identity";
import { taskFiltersFromParams } from "@/modules/tasks/schemas";
import { listTasks } from "@/modules/tasks/service";
import { TaskManager } from "@/modules/tasks/task-manager";

export async function generateMetadata() {
  const t = await getTranslations("tasks");
  return { title: t("title") };
}

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requireCompanyContext();
  const t = await getTranslations("tasks");

  if (!can(ctx, "leads.read")) {
    return <p className="text-sm text-muted-foreground">{t("noAccess")}</p>;
  }

  const filters = taskFiltersFromParams(await searchParams);
  const [tasks, members] = await Promise.all([listTasks(ctx, filters), listCompanyMembers(ctx)]);

  const href = (scope: string, show: string) => `/tasks?scope=${scope}&show=${show}`;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-title-2">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      {/* Two choices that don't depend on each other: what state the tasks are
          in is the page's tabs; whose they are, a switch beside them. */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <LinkTabs
          className="flex-1"
          tabs={(["open", "done"] as const).map((show) => ({
            href: href(filters.scope, show),
            label: t(`show.${show}`),
            active: filters.show === show,
          }))}
        />
        <LinkTabs
          variant="segmented"
          tabs={(["mine", "all"] as const).map((scope) => ({
            href: href(scope, filters.show),
            label: t(`scope.${scope}`),
            active: filters.scope === scope,
          }))}
        />
      </div>

      <TaskManager
        showDone={filters.show === "done"}
        currentUserId={ctx.user.id}
        members={members.map((member) => ({ id: member.userId, name: member.name }))}
        tasks={tasks.map((task) => ({
          id: task.id,
          title: task.title,
          notes: task.notes,
          dueLabel: task.dueAt
            ? formatDate(task.dueAt, ctx.company.formatLocale, ctx.company.timezone)
            : null,
          overdue: task.overdue,
          done: task.completedAt !== null,
          assignee: task.assignee?.name ?? task.assignee?.email ?? null,
          link: task.lead
            ? { href: `/leads/${task.lead.id}`, label: task.lead.title }
            : task.quote
              ? {
                  href: `/quotes/${task.quote.id}`,
                  label: formatQuoteNumber(ctx.company.quotePrefix, task.quote.number),
                }
              : task.contact
                ? {
                    href: `/contacts/${task.contact.id}`,
                    label: contactDisplayName(task.contact),
                  }
                : null,
        }))}
      />
    </div>
  );
}
