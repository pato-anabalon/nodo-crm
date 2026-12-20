import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { useTranslations } from "use-intl";
import { ListSkeleton } from "@/components/skeleton";
import { Empty, ErrorText, Failed } from "@/components/screen";
import { SortableList, SortHint } from "@/components/sortable";
import { useErrorText } from "@/lib/errors";
import { useReorder, useTodoListDetail } from "@/lib/queries";

/**
 * A list's open to-dos, one line each, in the order they'll be done. Done
 * ones aren't part of it — they sit below by when they were finished, as on
 * the web. Each drop is saved.
 */
export default function ReorderTodos() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations();
  const errorText = useErrorText();
  const list = useTodoListDetail(id);
  const reorder = useReorder(list.data?.list.jobId ?? "", id);

  if (list.isPending) return <ListSkeleton rows={4} />;
  if (!list.data) return <Failed text={errorText(list.error)} retry={() => list.refetch()} retryLabel={t("mobile.retry")} />;
  if (list.data.list.open.length < 2) return <Empty text={t("mobile.todos.nothingToReorder")} />;

  return (
    <View className="flex-1">
      <SortHint>{t("mobile.todos.reorderHint")}</SortHint>
      <View className="px-gutter">
        <ErrorText>{reorder.error ? errorText(reorder.error) : null}</ErrorText>
      </View>
      <SortableList
        items={list.data.list.open}
        keyOf={(todo) => todo.id}
        labelOf={(todo) => todo.title}
        dragLabel={(todo) => t("jobs.todos.dragTodo", { title: todo.title })}
        moveUpLabel={t("mobile.todos.moveUp")}
        moveDownLabel={t("mobile.todos.moveDown")}
        onReorder={(ids) => reorder.mutate(ids)}
      />
    </View>
  );
}
