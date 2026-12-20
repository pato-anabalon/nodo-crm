import { useLocalSearchParams } from "expo-router";
import { useTranslations } from "use-intl";
import { FormSkeleton } from "@/components/skeleton";
import { PostForm } from "@/components/post-form";
import { Failed } from "@/components/screen";
import { useErrorText } from "@/lib/errors";
import { useBoard } from "@/lib/queries";

/** A new post on the Message Board, or with `board=confidential` on the confidential one. */
export default function NewPost() {
  const { id, board } = useLocalSearchParams<{ id: string; board?: string }>();
  const confidential = board === "confidential";
  const t = useTranslations();
  const errorText = useErrorText();
  const data = useBoard(id, null, confidential);

  if (data.isPending) return <FormSkeleton fields={3} />;
  if (!data.data) return <Failed text={errorText(data.error)} retry={() => data.refetch()} retryLabel={t("mobile.retry")} />;

  return <PostForm jobId={id} confidential={confidential} categories={data.data.categories} others={data.data.others} />;
}
