import type { QueryKey, UseMutationResult } from "@tanstack/react-query";
import { Check, Ellipsis, Pencil, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslations } from "use-intl";
import { AttachButton, AttachmentStrip } from "@/components/attachments";
import { Avatar, personName } from "@/components/avatars";
import { useDialog } from "@/components/dialog";
import { FileGrid } from "@/components/files";
import { RichText } from "@/components/rich-text";
import { SendButton } from "@/components/send-button";
import { ErrorText } from "@/components/screen";
import { useColor } from "@/lib/brand";
import { useErrorText } from "@/lib/errors";
import { useElapsed } from "@/lib/format";
import { useCommentWrites, useMe } from "@/lib/queries";
import { htmlToPlainText, isFormatted } from "@/lib/todos";
import type { Comment } from "@/lib/types";
import { useAttachments, type UploadedFile } from "@/lib/uploads";

/**
 * A conversation under something — a to-do, a list, a post — drawn one way
 * wherever it is, as the web's `CommentThread` is: the stored HTML read-only,
 * its files, and a box to answer in plain text with photos.
 *
 * A comment the server says may be changed carries a menu: editing puts it
 * back in the box below, deleting asks first. `useThread` is the state the
 * list and the box share.
 */
export type Thread = ReturnType<typeof useThread>;

export function useThread(keys: QueryKey[]) {
  const [editing, setEditing] = useState<Comment | null>(null);
  const writes = useCommentWrites(keys);
  return { editing, edit: setEditing, stop: () => setEditing(null), ...writes };
}

export function Comments({ comments, thread }: { comments: Comment[]; thread: Thread }) {
  const t = useTranslations("jobs.board");
  const tc = useTranslations("mobile.comments");
  const errorText = useErrorText();
  const { data: me } = useMe();
  const { choose, confirm } = useDialog();
  const muted = useColor("muted-foreground");
  const ago = useElapsed(me?.company.formatLocale ?? "en-NZ", me?.company.timezone ?? "UTC");

  const options = async (comment: Comment) => {
    const picked = await choose({
      title: tc("options"),
      options: [
        ...(comment.canUpdate ? [{ value: "edit" as const, label: t("editComment"), icon: Pencil }] : []),
        ...(comment.canDelete ? [{ value: "delete" as const, label: t("deleteComment"), icon: Trash2, destructive: true }] : []),
      ],
      cancelLabel: tc("cancelEdit"),
    });
    if (picked === "edit") thread.edit(comment);
    if (picked === "delete") {
      const yes = await confirm({
        title: t("deleteCommentTitle"),
        body: t("deleteCommentBody"),
        confirmLabel: t("deleteComment"),
        cancelLabel: tc("cancelEdit"),
        destructive: true,
      });
      if (yes) thread.remove.mutate(comment.id);
    }
  };

  return (
    <View className="gap-stack-loose">
      <Text accessibilityRole="header" className="text-title-3 text-foreground">
        {t("comments", { count: comments.length })}
      </Text>
      <ErrorText>{thread.remove.error ? errorText(thread.remove.error) : null}</ErrorText>
      {comments.map((comment) => (
        <View key={comment.id} className={`flex-row gap-3 ${thread.editing?.id === comment.id ? "opacity-50" : ""}`}>
          {comment.author ? <Avatar person={comment.author} size={32} /> : <View className="size-8" />}
          <View className="flex-1 gap-1.5">
            <Text className="text-footnote text-muted-foreground">
              <Text className="font-semibold text-foreground">{personName(comment.author, "—")}</Text> · {ago(comment.createdAt)}
              {comment.editedAt ? ` · ${t("edited")}` : ""}
            </Text>
            <RichText html={comment.body} />
            <FileGrid files={comment.files} />
          </View>
          {comment.canUpdate || comment.canDelete ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tc("options")}
              onPress={() => void options(comment)}
              hitSlop={8}
              className="-mr-2 -mt-2 size-11 items-center justify-center"
            >
              <Ellipsis size={20} color={muted} />
            </Pressable>
          ) : null}
        </View>
      ))}
    </View>
  );
}

type Send = UseMutationResult<{ id: string }, Error, { body: string; uploads: UploadedFile[] }, unknown>;

/**
 * Pinned under the conversation, above the keyboard: what the thumb reaches.
 * Photos go up as they're picked. While a comment is being edited the box
 * holds its words and saves them over it; the files it already has stay.
 */
export function CommentComposer({ jobId, send, thread }: { jobId: string; send: Send; thread: Thread }) {
  // A fresh box per comment edited, so its words are where it starts.
  return <Box key={thread.editing?.id ?? "new"} jobId={jobId} send={send} thread={thread} />;
}

function Box({ jobId, send: add, thread }: { jobId: string; send: Send; thread: Thread }) {
  const t = useTranslations("jobs.board");
  const tc = useTranslations("mobile.comments");
  const errorText = useErrorText();
  const files = useAttachments(jobId);
  const insets = useSafeAreaInsets();
  const placeholder = useColor("muted-foreground");
  const editing = thread.editing;
  const [body, setBody] = useState(editing ? htmlToPlainText(editing.body) : "");
  const keeps = (editing?.files.length ?? 0) > 0;
  const ready = (body.trim() !== "" || files.ready.length > 0 || keeps) && !files.busy && !files.failed;
  const action = editing ? thread.update : add;

  const submit = () => {
    const uploads = files.ready;
    const done = () => {
      setBody("");
      files.drop(uploads);
      thread.stop();
    };
    if (editing) thread.update.mutate({ id: editing.id, body: body.trim(), uploads }, { onSuccess: done });
    else add.mutate({ body: body.trim(), uploads }, { onSuccess: done });
  };

  return (
    <View style={{ paddingBottom: Math.max(insets.bottom, 12) }} className="gap-2 border-t border-muted bg-card px-gutter pt-3">
      {editing ? (
        <View className="gap-1">
          <View className="flex-row items-center justify-between">
            <Text className="text-footnote font-medium text-foreground">{tc("editing")}</Text>
            <Pressable accessibilityRole="button" onPress={thread.stop} hitSlop={8} className="min-h-9 justify-center">
              <Text className="text-footnote font-medium text-brand-ink">{tc("cancelEdit")}</Text>
            </Pressable>
          </View>
          {isFormatted(editing.body) ? <Text className="text-footnote text-muted-foreground">{tc("formatted")}</Text> : null}
        </View>
      ) : null}
      <ErrorText>{action.error ? errorText(action.error) : null}</ErrorText>
      <AttachmentStrip items={files.items} onRemove={files.remove} onRetry={(key) => void files.retry(key)} />
      <View className="flex-row items-end gap-1">
        <AttachButton onPicked={(assets) => void files.add(assets)} />
        <TextInput
          value={body}
          onChangeText={setBody}
          placeholder={t("commentPlaceholder")}
          placeholderTextColor={placeholder}
          accessibilityLabel={t("comment")}
          autoFocus={!!editing}
          multiline
          className="max-h-32 min-h-12 flex-1 rounded-lg border border-input bg-field px-4 py-3 text-body text-foreground"
        />
        <SendButton
          label={editing ? t("saveComment") : t("addComment")}
          icon={editing ? Check : undefined}
          ready={ready}
          busy={action.isPending || files.busy}
          onPress={submit}
        />
      </View>
    </View>
  );
}
