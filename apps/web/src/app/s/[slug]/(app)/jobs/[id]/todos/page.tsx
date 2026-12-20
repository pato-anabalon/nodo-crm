import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { JobHeader } from "@/modules/jobs/job-header";
import { can } from "@/lib/auth/session";
import { requireJobContext } from "@/modules/jobs/access";
import { assignableMembers, listTodoLists } from "@/modules/jobs/todos/service";
import { createTodoListAction, reorderTodoListsAction, setTodoCompletedAction } from "@/modules/jobs/todos/actions";
import { listDataBuilder } from "@/modules/jobs/todos/list-data";
import { NewTodoListButton } from "@/modules/jobs/todos/list-controls";
import { TodoListsBoard } from "@/modules/jobs/todos/todo-lists";

export async function generateMetadata() {
  const t = await getTranslations("jobs.todos");
  return { title: t("title") };
}

export default async function TodosPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx, job } = await requireJobContext(id, "todos.read");
  const [t, lists, people] = await Promise.all([
    getTranslations("jobs.todos"),
    listTodoLists(ctx, job.id),
    assignableMembers(ctx, job.id),
  ]);
  const toData = await listDataBuilder(ctx, job.id, people);
  const open = lists.reduce((sum, list) => sum + list.open.length, 0);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <JobHeader
        job={job}
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {t("title")}
            {lists.length > 0 ? <Badge variant="neutral">{t("openCount", { count: open })}</Badge> : null}
          </span>
        }
        trail={[{ label: t("title") }]}
        actions={can(ctx, "todos.create") ? <NewTodoListButton action={createTodoListAction.bind(null, job.id)} /> : null}
      />

      {lists.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-8 text-center text-sm italic text-muted-foreground">
          {can(ctx, "todos.create") ? t("emptyCanCreate") : t("empty")}
        </p>
      ) : (
        <TodoListsBoard
          lists={lists.map(toData)}
          canReorder={can(ctx, "todos.update")}
          canComplete={can(ctx, "todos.complete")}
          onToggle={setTodoCompletedAction}
          onReorderLists={reorderTodoListsAction.bind(null, job.id)}
        />
      )}
    </div>
  );
}
