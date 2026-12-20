import { router } from "expo-router";
import { useRef, useState } from "react";
import { View } from "react-native";
import { useTranslations } from "use-intl";
import { useErrorText, useFieldError } from "@/lib/errors";
import { useScopeWrites } from "@/lib/queries";
import { Button } from "./button";
import { Field } from "./field";
import { FormScroll } from "./form-scroll";
import { PostEditor, usePostEditor } from "./post-editor";
import { ErrorText } from "./screen";

/**
 * A line of the scope of work, added or changed: its title, and its write-up
 * in the editor with the quote's `basic` toolbar — what the line was sold as
 * is often a formatted list, and it stays one.
 */
export function ScopeLineForm({ jobId, line }: { jobId: string; line?: { id: string; title: string; body: string | null } }) {
  const t = useTranslations();
  const errorText = useErrorText();
  const fieldError = useFieldError();
  const { save } = useScopeWrites(jobId);
  const [title, setTitle] = useState(line?.title ?? "");
  const editor = usePostEditor(line?.body ?? "", t("jobs.scope.lineBody"));
  // Reading the editor comes before the request; a second press in between would add the line twice.
  const [sending, setSending] = useState(false);
  const pressed = useRef(false);

  const submit = async () => {
    if (pressed.current) return;
    pressed.current = true;
    setSending(true);
    const release = () => {
      pressed.current = false;
      setSending(false);
    };
    try {
      const body = await editor.getHTML();
      save.mutate({ itemId: line?.id, title: title.trim(), body }, { onSuccess: () => router.back(), onError: release });
    } catch {
      release();
    }
  };

  const titleError = fieldError(save.error, "title");

  return (
    <FormScroll contentContainerClassName="gap-section px-gutter pb-section pt-stack-loose">
      <View className="gap-stack-loose">
        <Field label={t("jobs.scope.lineTitle")} value={title} onChangeText={setTitle} error={titleError} autoFocus={!line} />
        <PostEditor editor={editor} label={t("jobs.scope.lineBody")} profile="basic" />
      </View>
      <View className="gap-stack">
        {save.error && !titleError ? <ErrorText>{errorText(save.error)}</ErrorText> : null}
        <Button
          label={t(line ? "jobs.scope.save" : "jobs.scope.add")}
          busy={sending}
          disabled={!title.trim()}
          onPress={() => void submit()}
        />
      </View>
    </FormScroll>
  );
}
