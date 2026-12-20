import { useLocalSearchParams } from "expo-router";
import { useTranslations } from "use-intl";
import { ListForm } from "@/components/list-form";

/** A new list, at the bottom of the job's. */
export default function NewList() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations("mobile.todos");
  return <ListForm jobId={id} initial={{ name: "", description: "" }} submitLabel={t("createList")} />;
}
