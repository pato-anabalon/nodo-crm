import { router } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useTranslations } from "use-intl";
import { useCategoryName } from "@/lib/board";
import { useColor } from "@/lib/brand";
import { useErrorText, useFieldError } from "@/lib/errors";
import { haptic } from "@/lib/haptics";
import { useSavePost, type PostInput } from "@/lib/queries";
import { brandWash } from "@/lib/surface";
import type { JobFile, Person, PostCategory } from "@/lib/types";
import { useAttachments } from "@/lib/uploads";
import { AttachButton, UploadList } from "./attachments";
import { Button } from "./button";
import { Field } from "./field";
import { FormScroll } from "./form-scroll";
import { PostEditor, usePostEditor, webOnly } from "./post-editor";
import { RichText } from "./rich-text";
import { ErrorText } from "./screen";
import { Text } from "./text";
import { CurrentFiles, PeoplePicker } from "./todo-form";

type Notify = PostInput["notify"];

/**
 * Writing a post or changing one, as the web's form: a title, a category, the
 * body in the board's editor, files, and — until it is out — who hears about
 * it. A new post or a draft can go out now or be kept as a draft; a published
 * one is saved, and marked edited by the server.
 *
 * A body with what only the web can write (a table, alignment) isn't put in
 * the editor: it is shown as it is and not sent, so it stays whole.
 */
export function PostForm({
  jobId,
  confidential,
  post,
  categories,
  others,
}: {
  jobId: string;
  confidential: boolean;
  /** The post being changed; none for a new one. */
  post?: { id: string; title: string; body: string; categoryId: string | null; draft: boolean; files: JobFile[] };
  categories: PostCategory[];
  others: Person[];
}) {
  const t = useTranslations();
  const errorText = useErrorText();
  const fieldError = useFieldError();
  const save = useSavePost(jobId, confidential);
  const files = useAttachments(jobId);
  const [title, setTitle] = useState(post?.title ?? "");
  const [categoryId, setCategoryId] = useState(post?.categoryId ?? null);
  const [notify, setNotify] = useState<Notify>("followers");
  const [picked, setPicked] = useState<string[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [empty, setEmpty] = useState(false);
  const locked = post ? webOnly(post.body) : false;
  const editor = usePostEditor(post?.body ?? "", t("jobs.board.bodyPlaceholder"));
  const published = post ? !post.draft : false;
  // Which button is at work, from the press — reading the editor's HTML comes
  // before the request, and a second press in between would send twice.
  const [sending, setSending] = useState<"publish" | "draft" | null>(null);
  const pressed = useRef(false);
  const release = () => {
    pressed.current = false;
    setSending(null);
  };

  const submit = async (publish: boolean) => {
    // The ref answers within the same frame; the state is what the buttons draw.
    if (pressed.current) return;
    pressed.current = true;
    setSending(publish ? "publish" : "draft");
    let body: string | undefined;
    try {
      body = locked ? undefined : await editor.getHTML();
    } catch {
      return release();
    }
    // Out without a word in it is a post nobody can read; a draft may be empty.
    if (publish && body !== undefined && !body.replace(/<[^>]+>/g, "").trim()) {
      release();
      return setEmpty(true);
    }
    setEmpty(false);
    const uploads = files.ready;
    const values: PostInput = {
      title: title.trim(),
      body,
      categoryId,
      publish,
      notify,
      notifyUserIds: notify === "selected" ? picked : [],
      uploads,
      removeFileIds: removed,
    };
    save.mutate(
      { postId: post?.id, values },
      {
        onSuccess: ({ id }) => {
          haptic(publish ? "success" : "tap");
          files.drop(uploads);
          if (post || !publish) router.back();
          else router.replace({ pathname: "/posts/[id]", params: { id } });
        },
        onError: release,
      },
    );
  };

  const titleError = fieldError(save.error, "title");
  const ready = !!title.trim() && !files.busy && !files.failed;

  return (
    <FormScroll contentContainerClassName="gap-section px-gutter pb-section pt-stack-loose">
      <View className="gap-stack-loose">
        <Field
          label={t("jobs.board.postTitle")}
          value={title}
          onChangeText={setTitle}
          placeholder={t("jobs.board.titlePlaceholder")}
          error={titleError}
          autoFocus={!post}
        />
        {categories.length ? <CategoryPicker categories={categories} selected={categoryId} onSelect={setCategoryId} /> : null}
        {locked ? (
          <View className="gap-1.5">
            <Text className="text-footnote font-medium text-foreground">{t("jobs.board.body")}</Text>
            <Text className="text-footnote text-muted-foreground">{t("mobile.board.webOnly")}</Text>
            <View className="rounded-lg border border-input bg-field p-4">
              <RichText html={post!.body} />
            </View>
          </View>
        ) : (
          <PostEditor editor={editor} label={t("jobs.board.body")} />
        )}
        <View className="gap-1.5">
          <View className="flex-row items-center justify-between">
            <Text className="text-footnote font-medium text-foreground">{t("jobs.board.attach")}</Text>
            <AttachButton onPicked={(assets) => void files.add(assets)} />
          </View>
          <CurrentFiles
            files={post?.files ?? []}
            removed={removed}
            onToggle={(id) => setRemoved((current) => (current.includes(id) ? current.filter((other) => other !== id) : [...current, id]))}
          />
          <UploadList items={files.items} onRemove={files.remove} onRetry={(key) => void files.retry(key)} />
        </View>
        {published ? null : <NotifyPicker mode={notify} onMode={setNotify} others={others} picked={picked} onPick={setPicked} />}
      </View>
      <View className="gap-stack">
        {empty ? <ErrorText>{t("mobile.board.bodyEmpty")}</ErrorText> : null}
        {save.error && !titleError ? <ErrorText>{errorText(save.error)}</ErrorText> : null}
        {published ? (
          <Button label={t("jobs.board.saveChanges")} busy={sending !== null} disabled={!ready} onPress={() => void submit(true)} />
        ) : (
          <>
            <Button
              label={t("jobs.board.publish")}
              busy={sending === "publish"}
              disabled={!ready || sending !== null}
              onPress={() => void submit(true)}
            />
            <Button
              label={t("jobs.board.saveDraft")}
              variant="secondary"
              busy={sending === "draft"}
              disabled={!ready || sending !== null}
              onPress={() => void submit(false)}
            />
          </>
        )}
      </View>
    </FormScroll>
  );
}

/** The company's categories as chips, the chosen one in the company's colour; none is a choice too. */
function CategoryPicker({
  categories,
  selected,
  onSelect,
}: {
  categories: PostCategory[];
  selected: string | null;
  onSelect: (id: string | null) => void;
}) {
  const t = useTranslations("jobs.board");
  const name = useCategoryName();
  const wash = brandWash(useColor("primary"));
  const chips = [
    { id: null, label: t("noCategory") },
    ...categories.map((category) => ({ id: category.id, label: `${category.emoji} ${name(category)}` })),
  ];

  return (
    <View className="gap-1.5">
      <Text className="text-footnote font-medium text-foreground">{t("category")}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerClassName="gap-2">
        {chips.map((chip) => {
          const on = chip.id === selected;
          return (
            <Pressable
              key={chip.id ?? "none"}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => onSelect(chip.id)}
              className={`min-h-11 justify-center rounded-full border px-4 ${on ? "border-primary bg-card" : "border-muted bg-card active:bg-muted"}`}
              style={on ? wash : undefined}
            >
              <Text className={`text-callout font-medium ${on ? "text-brand-ink" : "text-card-foreground"}`}>{chip.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** Basecamp's three: everybody following the job, the people ticked, or nobody. */
function NotifyPicker({
  mode,
  onMode,
  others,
  picked,
  onPick,
}: {
  mode: Notify;
  onMode: (mode: Notify) => void;
  others: Person[];
  picked: string[];
  onPick: (ids: string[]) => void;
}) {
  const t = useTranslations("jobs.board");
  const modes: Notify[] = ["followers", "selected", "nobody"];

  return (
    <View className="gap-stack">
      <Text className="text-footnote font-medium text-foreground">{t("notifyLegend")}</Text>
      <View accessibilityRole="radiogroup" className="gap-1">
        {modes.map((value) => {
          const on = value === mode;
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => onMode(value)}
              className="min-h-12 flex-row items-start gap-3 rounded-lg py-2 active:bg-muted"
            >
              <View className={`mt-0.5 size-5 items-center justify-center rounded-full border-2 ${on ? "border-primary" : "border-input"}`}>
                {on ? <View className="size-2.5 rounded-full bg-primary" /> : null}
              </View>
              <View className="flex-1 gap-0.5">
                <Text className="text-body text-foreground">{t(`notify.${value}`)}</Text>
                <Text className="text-footnote text-muted-foreground">{t(`notify.${value}_hint`)}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {mode === "selected" ? (
        others.length ? (
          <PeoplePicker label={t("notify.selected")} members={others} selected={picked} onChange={onPick} />
        ) : (
          <Text className="text-callout text-muted-foreground">{t("nobodyElse")}</Text>
        )
      ) : null}
    </View>
  );
}
