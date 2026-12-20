import { Link, router, Stack, useLocalSearchParams } from "expo-router";
import { ArrowUpDown, Ellipsis, Pencil, Plus, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Text } from "@/components/text";
import { SectionsSkeleton } from "@/components/skeleton";
import { useTranslations } from "use-intl";
import { CommentComposer, Comments, useThread } from "@/components/comments";
import { useDialog } from "@/components/dialog";
import { RichText } from "@/components/rich-text";
import { ErrorText, Failed, HeaderButton } from "@/components/screen";
import { TodoRow } from "@/components/todo-row";
import { useColor } from "@/lib/brand";
import { useErrorText } from "@/lib/errors";
import { canOn, useAddListComment, useDeleteTodoThing, useJob, useMe, useSetDone, useTodoListDetail } from "@/lib/queries";
import { usePullRefresh } from "@/lib/pull-refresh";
import { cardShadow } from "@/lib/surface";

/**
 * One list on its own, as the web's list page: what it is for, its to-dos,
 * and the conversation about the list as a whole. Editing it, putting its
 * to-dos in order and deleting it are in the header's menu.
 */
export default function ListScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations();
  const errorText = useErrorText();
  const list = useTodoListDetail(id);
  const pull = usePullRefresh(() => list.refetch());
  const jobId = list.data?.list.jobId ?? "";
  const job = useJob(jobId);
  const setDone = useSetDone(jobId);
  const remove = useDeleteTodoThing(jobId, "list");
  const addComment = useAddListComment(id);
  const thread = useThread([["todo-list", id]]);
  const { data: me } = useMe();
  const { choose, confirm } = useDialog();
  const [showDone, setShowDone] = useState(false);
  const spinner = useColor("muted-foreground");
  const plus = useColor("brand-ink");

  if (list.isPending || (list.data && job.isPending)) return <SectionsSkeleton sections={1} rows={4} />;
  if (!list.data) return <Failed text={errorText(list.error)} retry={() => list.refetch()} retryLabel={t("mobile.retry")} />;

  const detail = list.data.list;
  const formatLocale = me?.company.formatLocale ?? "en-NZ";
  const canEdit = canOn(job.data, "todos.update");
  const canDelete = canOn(job.data, "todos.delete");
  const canCreate = canOn(job.data, "todos.create");
  const canComplete = canOn(job.data, "todos.complete");
  const total = detail.open.length + detail.done.length;

  const menu = async () => {
    const picked = await choose({
      title: detail.name,
      options: [
        ...(canEdit ? [{ value: "edit" as const, label: t("jobs.todos.editList"), icon: Pencil }] : []),
        ...(canEdit && detail.open.length > 1 ? [{ value: "order" as const, label: t("mobile.todos.reorderTodos"), icon: ArrowUpDown }] : []),
        ...(canDelete ? [{ value: "delete" as const, label: t("jobs.todos.delete"), icon: Trash2, destructive: true }] : []),
      ],
      cancelLabel: t("mobile.attach.cancel"),
    });
    if (picked === "edit") router.push({ pathname: "/todo-lists/[id]/edit", params: { id } });
    if (picked === "order") router.push({ pathname: "/todo-lists/[id]/reorder", params: { id } });
    if (picked === "delete") {
      const yes = await confirm({
        title: t("jobs.todos.deleteListTitle", { name: detail.name }),
        body: t("jobs.todos.deleteListBody"),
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
          title: detail.name,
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
          <View className="gap-1">
            <Text accessibilityRole="header" className="text-title-2 text-foreground">
              {detail.name}
            </Text>
            {total ? <Text className="text-footnote text-muted-foreground">{t("jobs.todos.progress", { done: detail.done.length, total })}</Text> : null}
          </View>
          {detail.description ? <RichText html={detail.description} /> : null}
          <ErrorText>{setDone.error ? errorText(setDone.error) : remove.error ? errorText(remove.error) : null}</ErrorText>

          <View className="overflow-hidden rounded-xl border border-muted bg-card" style={cardShadow}>
            {detail.open.map((todo, index) => (
              <View key={todo.id} className={index ? "border-t border-border" : ""}>
                <TodoRow todo={todo} formatLocale={formatLocale} canComplete={canComplete} onTick={(done) => setDone.mutate({ id: todo.id, done })} />
              </View>
            ))}
            {detail.open.length === 0 ? (
              <Text className="px-card-pad py-3 text-callout text-muted-foreground">{total ? t("jobs.todos.allDone") : t("mobile.todos.noTodos")}</Text>
            ) : null}
            {canCreate ? (
              <Link href={{ pathname: "/todo-lists/[id]/new", params: { id, jobId } }} asChild>
                <Pressable accessibilityRole="button" className="min-h-12 flex-row items-center gap-2 border-t border-border px-card-pad active:bg-muted">
                  <Plus size={20} color={plus} />
                  <Text className="text-callout font-medium text-brand-ink">{t("jobs.todos.addTodo")}</Text>
                </Pressable>
              </Link>
            ) : null}
          </View>

          {detail.done.length ? (
            <Pressable accessibilityRole="button" onPress={() => setShowDone(!showDone)} className="-mt-stack min-h-11 justify-center self-start">
              <Text className="text-callout font-medium text-brand-ink">
                {showDone ? t("jobs.todos.hideDone") : t("jobs.todos.showDone", { count: detail.done.length })}
              </Text>
            </Pressable>
          ) : null}
          {showDone ? (
            <View className="overflow-hidden rounded-xl border border-muted bg-card" style={cardShadow}>
              {detail.done.map((todo, index) => (
                <View key={todo.id} className={index ? "border-t border-border" : ""}>
                  <TodoRow todo={todo} formatLocale={formatLocale} canComplete={canComplete} onTick={(done) => setDone.mutate({ id: todo.id, done })} />
                </View>
              ))}
            </View>
          ) : null}

          <Comments comments={detail.comments} thread={thread} />
        </ScrollView>
        {canOn(job.data, "comments.create") || thread.editing ? <CommentComposer jobId={jobId} send={addComment} thread={thread} /> : null}
      </KeyboardAvoidingView>
    </>
  );
}
