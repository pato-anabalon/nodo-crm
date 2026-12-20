import { useLocalSearchParams } from "expo-router";
import { useTranslations } from "use-intl";
import { FormSkeleton } from "@/components/skeleton";
import { PostForm } from "@/components/post-form";
import { Failed } from "@/components/screen";
import { useErrorText } from "@/lib/errors";
import { useBoard, usePost } from "@/lib/queries";

export default function EditPost() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations();
  const errorText = useErrorText();
  const post = usePost(id);
  const detail = post.data?.post;
  const confidential = detail?.board === "CONFIDENTIAL";
  const board = useBoard(detail?.jobId ?? "", null, confidential);

  if (post.isPending || (detail && board.isPending)) return <FormSkeleton fields={3} />;
  if (!detail || !board.data) {
    return <Failed text={errorText(post.error ?? board.error)} retry={() => void Promise.all([post.refetch(), board.refetch()])} retryLabel={t("mobile.retry")} />;
  }

  return (
    <PostForm
      jobId={detail.jobId}
      confidential={confidential}
      post={{ id: detail.id, title: detail.title, body: detail.body, categoryId: detail.category?.id ?? null, draft: detail.draft, files: detail.files }}
      categories={board.data.categories}
      others={board.data.others}
    />
  );
}
