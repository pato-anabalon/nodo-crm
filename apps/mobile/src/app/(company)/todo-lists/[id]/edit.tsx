import { useLocalSearchParams } from "expo-router";
import { useTranslations } from "use-intl";
import { FormSkeleton } from "@/components/skeleton";
import { ListForm } from "@/components/list-form";
import { Failed } from "@/components/screen";
import { useErrorText } from "@/lib/errors";
import { useTodoListDetail } from "@/lib/queries";
import { htmlToPlainText, isFormatted } from "@/lib/todos";

export default function EditList() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations();
  const errorText = useErrorText();
  const list = useTodoListDetail(id);

  if (list.isPending) return <FormSkeleton fields={2} />;
  if (!list.data) return <Failed text={errorText(list.error)} retry={() => list.refetch()} retryLabel={t("mobile.retry")} />;

  const detail = list.data.list;
  return (
    <ListForm
      jobId={detail.jobId}
      listId={detail.id}
      initial={{ name: detail.name, description: htmlToPlainText(detail.description) }}
      descriptionFormatted={isFormatted(detail.description)}
      submitLabel={t("jobs.todos.saveTodo")}
    />
  );
}
