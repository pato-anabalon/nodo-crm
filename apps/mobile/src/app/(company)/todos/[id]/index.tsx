import { router, Stack, useLocalSearchParams } from "expo-router";
import { Ellipsis, Pencil, Trash2 } from "lucide-react-native";
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View } from "react-native";
import { Text } from "@/components/text";
import { DetailSkeleton } from "@/components/skeleton";
import { Badge } from "@/components/badge";
import { useTranslations } from "use-intl";
import { Avatar, personName } from "@/components/avatars";
import { TodoCheck } from "@/components/check";
import { CommentComposer, Comments, useThread } from "@/components/comments";
import { useDialog } from "@/components/dialog";
import { FileGrid } from "@/components/files";
import { RichText } from "@/components/rich-text";
import { ErrorText, Failed, HeaderButton } from "@/components/screen";
import { useColor } from "@/lib/brand";
import { useErrorText } from "@/lib/errors";
import { formatDay } from "@/lib/format";
import { canOn, useAddTodoComment, useDeleteTodoThing, useJob, useMe, useSetDone, useTodo } from "@/lib/queries";
import { usePullRefresh } from "@/lib/pull-refresh";
import type { TodoDetail } from "@/lib/types";
import { cardShadow } from "@/lib/surface";

/**
 * One to-do: ticking it, what it is, who has it, its notes and files, and its
 * conversation. Editing and deleting it are in the header's menu, as the
 * web's are in the to-do's own.
 */
export default function TodoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations();
  const errorText = useErrorText();
  const todo = useTodo(id);
  const pull = usePullRefresh(() => todo.refetch());
  const job = useJob(todo.data?.todo.jobId ?? "");
  const setDone = useSetDone(todo.data?.todo.jobId ?? "");
  const addComment = useAddTodoComment(id);
  const remove = useDeleteTodoThing(todo.data?.todo.jobId ?? "", "todo");
  const thread = useThread([["todo", id]]);
  const { choose, confirm } = useDialog();
  const spinner = useColor("muted-foreground");

  if (todo.isPending || (todo.data && job.isPending)) return <DetailSkeleton />;
  if (!todo.data) return <Failed text={errorText(todo.error)} retry={() => todo.refetch()} retryLabel={t("mobile.retry")} />;

  const detail = todo.data.todo;
  const canEdit = canOn(job.data, "todos.update");
  const canDelete = canOn(job.data, "todos.delete");
  const canComment = canOn(job.data, "comments.create");

  const menu = async () => {
    const picked = await choose({
      title: detail.title,
      options: [
        ...(canEdit ? [{ value: "edit" as const, label: t("jobs.todos.editTodo"), icon: Pencil }] : []),
        ...(canDelete ? [{ value: "delete" as const, label: t("jobs.todos.delete"), icon: Trash2, destructive: true }] : []),
      ],
      cancelLabel: t("mobile.attach.cancel"),
    });
    if (picked === "edit") router.push({ pathname: "/todos/[id]/edit", params: { id } });
    if (picked === "delete") {
      const yes = await confirm({
        title: t("jobs.todos.deleteTodoTitle", { title: detail.title }),
        body: t("jobs.todos.deleteTodoBody"),
        confirmLabel: t("jobs.todos.delete"),
        cancelLabel: t("mobile.attach.cancel"),
        destructive: true,
      });
      if (yes) remove.mutate(detail.id, { onSuccess: () => router.back() });
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: detail.list.name,
          headerRight:
            canEdit || canDelete ? () => <HeaderButton icon={Ellipsis} label={t("mobile.todos.more")} onPress={() => void menu()} /> : undefined,
        }}
      />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={100} className="flex-1">
        <ScrollView
          contentContainerClassName="gap-section px-gutter pb-section pt-stack"
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl {...pull} tintColor={spinner} />}
        >
          <View className="flex-row items-start gap-1">
            <View className="-ml-3">
              <TodoCheck
                done={detail.done}
                label={t(detail.done ? "jobs.todos.markOpen" : "jobs.todos.markDone", { title: detail.title })}
                disabled={!canOn(job.data, "todos.complete")}
                onChange={(done) => setDone.mutate({ id: detail.id, done })}
              />
            </View>
            <Text
              accessibilityRole="header"
              className={`flex-1 pt-2 text-title-2 ${detail.done ? "text-muted-foreground line-through" : "text-foreground"}`}
            >
              {detail.title}
            </Text>
          </View>
          <ErrorText>{setDone.error ? errorText(setDone.error) : remove.error ? errorText(remove.error) : null}</ErrorText>

          <Facts todo={detail} />
          {detail.notes ? <RichText html={detail.notes} /> : null}
          <FileGrid files={detail.files} />

          <Comments comments={detail.comments} thread={thread} />
        </ScrollView>
        {canComment || thread.editing ? <CommentComposer jobId={detail.jobId} send={addComment} thread={thread} /> : null}
      </KeyboardAvoidingView>
    </>
  );
}

/** When, who has it, who wrote it down and who finished it — the web's sidebar, stacked. */
function Facts({ todo }: { todo: TodoDetail }) {
  const t = useTranslations("jobs.todos");
  const { data: me } = useMe();
  const formatLocale = me?.company.formatLocale ?? "en-NZ";
  const day = (iso: string) =>
    new Intl.DateTimeFormat(formatLocale, { day: "numeric", month: "short", timeZone: me?.company.timezone }).format(new Date(iso));
  const due = todo.dueOn ? formatDay(todo.dueOn, formatLocale) : null;
  const starts = todo.startsOn ? formatDay(todo.startsOn, formatLocale) : null;
  const when = starts && due ? t("dates.range", { start: starts, end: due }) : due ? t("dates.due", { date: due }) : starts ? t("dates.starts", { date: starts }) : t("noDates");

  return (
    <View className="gap-stack-loose rounded-xl border border-muted bg-card p-card-pad" style={cardShadow}>
      <Fact label={t("when")}>
        <View className="flex-row flex-wrap items-center gap-2">
          <Text className={`text-callout ${todo.overdue ? "font-medium text-danger" : "text-card-foreground"}`}>{when}</Text>
          {todo.overdue ? <Badge tone="danger">{t("overdue")}</Badge> : null}
        </View>
      </Fact>
      <Fact label={t("assignees")}>
        {todo.assignees.length ? (
          <View className="gap-1.5">
            {todo.assignees.map((person) => (
              <View key={person.id} className="flex-row items-center gap-2">
                <Avatar person={person} size={24} />
                <Text className="text-callout text-card-foreground">{personName(person)}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text className="text-callout text-muted-foreground">{t("unassigned")}</Text>
        )}
      </Fact>
      <Text className="text-footnote text-muted-foreground">
        {t("addedBy", { name: personName(todo.createdBy, t("someone")), when: day(todo.createdAt) })}
        {todo.done && todo.completedAt
          ? `\n${t("completedBy", { name: personName(todo.completedBy, t("someone")), when: day(todo.completedAt) })}`
          : ""}
      </Text>
    </View>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View className="gap-1">
      <Text className="text-label text-muted-foreground">{label}</Text>
      {children}
    </View>
  );
}
