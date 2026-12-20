import { useLocalSearchParams } from "expo-router";
import { useTranslations } from "use-intl";
import { ListSkeleton } from "@/components/skeleton";
import { Empty, ErrorText, Failed } from "@/components/screen";
import { SortableList, SortHint } from "@/components/sortable";
import { useErrorText } from "@/lib/errors";
import { useReorder, useTodoLists } from "@/lib/queries";
import { View } from "react-native";

/** The job's lists, one line each, in the order the work goes. Each drop is saved. */
export default function ReorderLists() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations();
  const errorText = useErrorText();
  const lists = useTodoLists(id);
  const reorder = useReorder(id, null);

  if (lists.isPending) return <ListSkeleton rows={4} />;
  if (!lists.data) return <Failed text={errorText(lists.error)} retry={() => lists.refetch()} retryLabel={t("mobile.retry")} />;
  if (lists.data.lists.length < 2) return <Empty text={t("mobile.todos.nothingToReorder")} />;

  return (
    <View className="flex-1">
      <SortHint>{t("mobile.todos.reorderHint")}</SortHint>
      <View className="px-gutter">
        <ErrorText>{reorder.error ? errorText(reorder.error) : null}</ErrorText>
      </View>
      <SortableList
        items={lists.data.lists}
        keyOf={(list) => list.id}
        labelOf={(list) => list.name}
        dragLabel={(list) => t("jobs.todos.dragList", { name: list.name })}
        moveUpLabel={t("mobile.todos.moveUp")}
        moveDownLabel={t("mobile.todos.moveDown")}
        onReorder={(ids) => reorder.mutate(ids)}
      />
    </View>
  );
}
