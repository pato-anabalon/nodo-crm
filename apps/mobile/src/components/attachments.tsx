import { Image } from "expo-image";
import { Camera, CircleCheck, FileText, FolderOpen, Images, Paperclip, RotateCcw, Video, X } from "lucide-react-native";
import type { ReactNode } from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/text";
import { useDialog } from "@/components/dialog";
import { useTranslations } from "use-intl";
import { useColor } from "@/lib/brand";
import { useErrorText } from "@/lib/errors";
import { formatSize } from "@/lib/format";
import { useMe } from "@/lib/queries";
import { cardShadow } from "@/lib/surface";
import { uploadSummary } from "@/lib/upload-rules";
import { pickDocuments, pickMedia, type Attachment, type PickedFile } from "@/lib/uploads";

/**
 * The button that adds files: the camera, the photo library or Files, asked
 * on the app's own sheet, the same on both phones. A refused camera says
 * where to allow it rather than doing nothing.
 */
export function AttachButton({ onPicked, disabled }: { onPicked: (files: PickedFile[]) => void; disabled?: boolean }) {
  const t = useTranslations("mobile.attach");
  const icon = useColor("brand-ink");
  const { confirm, choose } = useDialog();

  const pick = async (source: "camera" | "library" | "files") => {
    if (source === "files") {
      const files = await pickDocuments();
      if (files.length) onPicked(files);
      return;
    }
    const result = await pickMedia(source);
    if ("denied" in result) {
      const open = await confirm({ title: t("cameraDenied"), confirmLabel: t("openSettings"), cancelLabel: t("cancel") });
      if (open) void Linking.openSettings();
      return;
    }
    if (result.files.length) onPicked(result.files);
  };

  const ask = async () => {
    const source = await choose({
      title: t("add"),
      options: [
        { value: "camera", label: t("camera"), icon: Camera },
        { value: "library", label: t("library"), icon: Images },
        { value: "files", label: t("files"), icon: FolderOpen },
      ],
      cancelLabel: t("cancel"),
    });
    if (source) void pick(source);
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("add")}
      disabled={disabled}
      onPress={() => void ask()}
      hitSlop={4}
      className={`size-12 items-center justify-center rounded-xl active:bg-muted ${disabled ? "opacity-50" : ""}`}
    >
      <Paperclip size={24} color={icon} />
    </Pressable>
  );
}

/** What is going up with the message: each with its progress, a way to take it off, and a retry when it failed. */
export function AttachmentStrip({
  items,
  onRemove,
  onRetry,
}: {
  items: Attachment[];
  onRemove: (key: string) => void;
  onRetry: (key: string) => void;
}) {
  const errorText = useErrorText();
  const failed = items.find((item) => item.status === "failed");
  if (items.length === 0) return null;

  return (
    <View className="gap-1.5">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 py-1">
        {items.map((item) => (
          <Tile key={item.key} item={item} onRemove={() => onRemove(item.key)} onRetry={() => onRetry(item.key)} />
        ))}
      </ScrollView>
      {failed ? <Text className="text-footnote text-destructive">{errorText(failed.error)}</Text> : null}
    </View>
  );
}

function Tile({ item, onRemove, onRetry }: { item: Attachment; onRemove: () => void; onRetry: () => void }) {
  const t = useTranslations("mobile.attach");
  // Over the photo, where the scrim makes white the one colour that always reads.
  const white = "#ffffff";
  const muted = useColor("muted-foreground");

  return (
    <View className={`size-16 overflow-hidden rounded-lg ${item.status === "failed" ? "border-2 border-destructive" : ""}`}>
      {item.kind === "image" ? (
        <Image source={item.preview} style={{ width: "100%", height: "100%" }} contentFit="cover" />
      ) : item.kind === "video" ? (
        <View className="flex-1 items-center justify-center bg-muted">
          <Video size={22} color={muted} />
        </View>
      ) : (
        <View className="flex-1 items-center justify-center gap-0.5 bg-muted px-1">
          <FileText size={18} color={muted} />
          <Text className="text-center text-caption text-foreground" numberOfLines={2}>
            {item.name}
          </Text>
        </View>
      )}
      {item.status === "uploading" ? (
        <View className="absolute inset-0 items-center justify-center bg-black/50">
          {/* How far it is, once the bytes are moving; before that it's still being made smaller. */}
          {item.progress > 0 ? (
            <Text className="text-caption font-semibold tabular-nums text-white">{Math.round(item.progress * 100)}%</Text>
          ) : (
            <ActivityIndicator color={white} />
          )}
          <View className="absolute bottom-0 left-0 h-1 bg-white" style={{ width: `${Math.round(item.progress * 100)}%` }} />
        </View>
      ) : null}
      {item.status === "failed" ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("retry")}
          onPress={onRetry}
          className="absolute inset-0 items-center justify-center bg-black/40"
        >
          <RotateCcw size={20} color={white} />
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("remove")}
        onPress={onRemove}
        hitSlop={10}
        className="absolute right-0.5 top-0.5 size-5 items-center justify-center rounded-full bg-black/60"
      >
        <X size={12} color={white} />
      </Pressable>
    </View>
  );
}

/**
 * Uploads as a list, where there is room for one — Docs, a to-do's form, a
 * post: the whole batch on one line (how many are up, a bar for all of it)
 * and a row per file with its picture, its name, its weight and where it
 * stands — being made smaller, going up and how far, up, or why it didn't —
 * with a retry and a way to take it off. Beside a message box the strip's
 * tiles stay: there the room is the words'.
 *
 * `filing` is the step after the bytes, when the files are being added to
 * whatever they were uploaded for; `children` go under the rows.
 */
export function UploadList({
  items,
  onRemove,
  onRetry,
  filing = false,
  children,
}: {
  items: Attachment[];
  onRemove: (key: string) => void;
  onRetry: (key: string) => void;
  filing?: boolean;
  children?: ReactNode;
}) {
  const t = useTranslations("mobile.uploads");
  if (items.length === 0) return null;

  const summary = uploadSummary(items);
  const title = filing
    ? t("filing")
    : summary.uploading
      ? t("progress", { done: summary.done, total: summary.total })
      : summary.failed
        ? t("failedCount", { count: summary.failed })
        : t("allDone", { total: summary.total });
  const percent = Math.round(summary.fraction * 100);
  // Numbered within their kind, for the ones the picker gave no name.
  const seen = { image: 0, video: 0, document: 0 };
  const labels = items.map((item) => {
    seen[item.kind] += 1;
    if (item.name) return item.name;
    return t(item.kind === "image" ? "photo" : item.kind, { n: seen[item.kind] });
  });

  return (
    <View className="overflow-hidden rounded-xl border border-muted bg-card" style={cardShadow}>
      <View className="gap-2 px-card-pad pb-3 pt-card-pad">
        <View className="flex-row items-center gap-3">
          <Text
            accessibilityLiveRegion="polite"
            className={`flex-1 text-headline ${summary.failed && !summary.uploading ? "text-danger" : "text-card-foreground"}`}
          >
            {title}
          </Text>
          {summary.uploading ? <Text className="text-footnote tabular-nums text-muted-foreground">{percent}%</Text> : null}
        </View>
        <Bar fraction={filing ? 1 : summary.fraction} />
      </View>
      {items.map((item, index) => (
        <UploadRow key={item.key} item={item} label={labels[index]} onRemove={() => onRemove(item.key)} onRetry={() => onRetry(item.key)} />
      ))}
      {children ? <View className="gap-stack border-t border-border px-card-pad py-3">{children}</View> : null}
    </View>
  );
}

function UploadRow({ item, label, onRemove, onRetry }: { item: Attachment; label: string; onRemove: () => void; onRetry: () => void }) {
  const t = useTranslations("mobile.uploads");
  const errorText = useErrorText();
  const { data: me } = useMe();
  const muted = useColor("muted-foreground");
  const success = useColor("success");
  const ink = useColor("brand-ink");
  const percent = Math.round(item.progress * 100);
  const status =
    item.status === "failed"
      ? errorText(item.error)
      : item.status === "done"
        ? t("done")
        : item.progress > 0
          ? t("uploading", { percent })
          : t("preparing");
  const size = item.size ? formatSize(item.size, me?.company.formatLocale ?? "en-NZ") : null;

  return (
    <View className="min-h-16 flex-row items-center gap-3 border-t border-border py-2.5 pl-card-pad pr-1">
      <View className="size-11 overflow-hidden rounded-md bg-muted">
        {item.kind === "image" ? (
          <Image source={item.preview} style={{ width: "100%", height: "100%" }} contentFit="cover" />
        ) : (
          <View className="flex-1 items-center justify-center">
            {item.kind === "video" ? <Video size={20} color={muted} /> : <FileText size={20} color={muted} />}
          </View>
        )}
      </View>
      <View className="flex-1 gap-1">
        <Text className="text-callout text-card-foreground" numberOfLines={1} ellipsizeMode="middle">
          {label}
        </Text>
        <Text className={`text-footnote ${item.status === "failed" ? "text-danger" : "text-muted-foreground"}`} numberOfLines={2}>
          {size ? `${status} · ${size}` : status}
        </Text>
        {item.status === "uploading" ? <Bar fraction={item.progress} thin /> : null}
      </View>
      {item.status === "done" ? (
        <View className="size-11 items-center justify-center">
          <CircleCheck size={20} color={success} accessibilityLabel={t("done")} />
        </View>
      ) : null}
      {item.status === "failed" ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("retry", { name: label })}
          onPress={onRetry}
          className="size-11 items-center justify-center rounded-lg active:bg-muted"
        >
          <RotateCcw size={20} color={ink} />
        </Pressable>
      ) : null}
      {item.status !== "done" ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("remove", { name: label })}
          onPress={onRemove}
          className="size-11 items-center justify-center rounded-lg active:bg-muted"
        >
          <X size={18} color={muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** How far along, as a bar on its own track; a screen reader hears the share. */
function Bar({ fraction, thin = false }: { fraction: number; thin?: boolean }) {
  const percent = Math.round(Math.min(1, Math.max(0, fraction)) * 100);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      className={`overflow-hidden rounded-full bg-muted ${thin ? "h-1" : "h-1.5"}`}
    >
      <View className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
    </View>
  );
}
