import { useLocalSearchParams } from "expo-router";
import { useTranslations } from "use-intl";
import { FormSkeleton } from "@/components/skeleton";
import { Failed } from "@/components/screen";
import { ScopeLineForm } from "@/components/scope-line-form";
import { useErrorText } from "@/lib/errors";
import { useScope } from "@/lib/queries";

/** A line changed; the history keeps what it said before. */
export default function EditScopeLine() {
  const { id, itemId } = useLocalSearchParams<{ id: string; itemId: string }>();
  const t = useTranslations();
  const errorText = useErrorText();
  const scope = useScope(id);

  if (scope.isPending) return <FormSkeleton fields={2} />;
  const line = scope.data?.items.find((item) => item.id === itemId);
  if (!line) return <Failed text={errorText(scope.error)} retry={() => scope.refetch()} retryLabel={t("mobile.retry")} />;

  return <ScopeLineForm jobId={id} line={line} />;
}
