import { router, Stack, useLocalSearchParams } from "expo-router";
import { Ellipsis, Pencil, Trash2 } from "lucide-react-native";
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View } from "react-native";
import { Text } from "@/components/text";
import { DetailSkeleton } from "@/components/skeleton";
import { Badge } from "@/components/badge";
import { useTranslations } from "use-intl";
import { Avatar, personName } from "@/components/avatars";
import { CommentComposer, Comments, useThread } from "@/components/comments";
import { FileGrid } from "@/components/files";
import { RichText } from "@/components/rich-text";
import { useDialog } from "@/components/dialog";
import { ErrorText, Failed, HeaderButton } from "@/components/screen";
import { useCategoryName } from "@/lib/board";
import { useColor } from "@/lib/brand";
import { useErrorText } from "@/lib/errors";
import { useElapsed } from "@/lib/format";
import { canOn, useAddPostComment, useDeletePost, useJob, useMe, usePost } from "@/lib/queries";
import { usePullRefresh } from "@/lib/pull-refresh";

/**
 * One post, read as the web draws it — the board's full rich text — with its
 * files and its conversation. Its author (or a moderator) edits and deletes it
 * from the header's menu. A draft is its author's alone: it says so, and
 * takes no comments until it is out.
 */
export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations();
  const errorText = useErrorText();
  const post = usePost(id);
  const pull = usePullRefresh(() => post.refetch());
  const jobId = post.data?.post.jobId ?? "";
  const job = useJob(jobId);
  const addComment = useAddPostComment(id, jobId);
  const remove = useDeletePost(jobId);
  const { choose, confirm } = useDialog();
  const thread = useThread([
    ["post", id],
    ["job", jobId],
  ]);
  const { data: me } = useMe();
  const ago = useElapsed(me?.company.formatLocale ?? "en-NZ", me?.company.timezone ?? "UTC");
  const categoryName = useCategoryName();
  const spinner = useColor("muted-foreground");

  if (post.isPending || (post.data && job.isPending)) return <DetailSkeleton />;
  if (!post.data) return <Failed text={errorText(post.error)} retry={() => post.refetch()} retryLabel={t("mobile.retry")} />;

  const detail = post.data.post;

  const menu = async () => {
    const picked = await choose({
      title: detail.title,
      options: [
        ...(detail.canUpdate
          ? [{ value: "edit" as const, label: t(detail.draft ? "jobs.board.editDraft" : "jobs.board.editPost"), icon: Pencil }]
          : []),
        ...(detail.canDelete ? [{ value: "delete" as const, label: t("jobs.board.deletePost"), icon: Trash2, destructive: true }] : []),
      ],
      cancelLabel: t("mobile.attach.cancel"),
    });
    if (picked === "edit") router.push({ pathname: "/posts/[id]/edit", params: { id } });
    if (picked === "delete") {
      const yes = await confirm({
        title: t("jobs.board.deletePostTitle", { title: detail.title }),
        body: t("jobs.board.deletePostBody"),
        confirmLabel: t("jobs.board.deletePost"),
        cancelLabel: t("mobile.attach.cancel"),
        destructive: true,
      });
      if (yes) remove.mutate(detail.id, { onSuccess: () => router.back() });
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={100} className="flex-1">
      <Stack.Screen
        options={{
          ...(detail.board === "CONFIDENTIAL" ? { title: t("jobs.board.confidential.title") } : {}),
          headerRight:
            detail.canUpdate || detail.canDelete
              ? () => <HeaderButton icon={Ellipsis} label={t("mobile.todos.more")} onPress={() => void menu()} />
              : undefined,
        }}
      />
      <ScrollView
        contentContainerClassName="gap-section px-gutter pb-section pt-stack"
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl {...pull} tintColor={spinner} />}
      >
        <View className="gap-stack-loose">
          {detail.draft ? (
            <View className="rounded-lg bg-warning-soft px-3 py-2">
              <Text className="text-footnote font-medium text-warning">{t("jobs.board.draftNotice")}</Text>
            </View>
          ) : null}
          {detail.category ? (
            <Badge tone="neutral">
              {detail.category.emoji} {categoryName(detail.category)}
            </Badge>
          ) : null}
          <Text accessibilityRole="header" className="text-title-2 text-foreground">
            {detail.title}
          </Text>
          <View className="flex-row items-center gap-2">
            {detail.author ? <Avatar person={detail.author} size={28} /> : null}
            <Text className="flex-1 text-footnote text-muted-foreground">
              <Text className="font-semibold text-foreground">{personName(detail.author, t("jobs.board.someone"))}</Text> ·{" "}
              {detail.publishedAt ? ago(detail.publishedAt) : ""}
              {detail.editedAt ? ` · ${t("jobs.board.edited")}` : ""}
            </Text>
          </View>
        </View>

        <ErrorText>{remove.error ? errorText(remove.error) : null}</ErrorText>
        {detail.body ? <RichText html={detail.body} /> : null}
        <FileGrid files={detail.files} />
        {detail.draft ? null : <Comments comments={detail.comments} thread={thread} />}
      </ScrollView>
      {!detail.draft && (canOn(job.data, "comments.create") || thread.editing) ? (
        <CommentComposer jobId={detail.jobId} send={addComment} thread={thread} />
      ) : null}
    </KeyboardAvoidingView>
  );
}
