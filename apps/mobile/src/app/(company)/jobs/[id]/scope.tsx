import * as Clipboard from "expo-clipboard";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Check, Copy, Ellipsis, Pencil, Plus, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { useTranslations } from "use-intl";
import { useDialog } from "@/components/dialog";
import { RichText } from "@/components/rich-text";
import { Empty, ErrorText, Failed, HeaderButton, HeaderButtons } from "@/components/screen";
import { Text } from "@/components/text";
import { CardsSkeleton } from "@/components/skeleton";
import { useColor } from "@/lib/brand";
import { useErrorText } from "@/lib/errors";
import { canOn, useJob, useMe, useScope, useScopeWrites } from "@/lib/queries";
import { usePullRefresh } from "@/lib/pull-refresh";
import { cardShadow } from "@/lib/surface";
import { htmlToPlainText } from "@/lib/todos";
import type { Scope } from "@/lib/types";

type Line = Scope["items"][number];

/** A line as the plain text a to-do or a message wants: its title, then its write-up. */
const asText = (line: Line) => {
  const body = htmlToPlainText(line.body);
  return body ? `${line.title}\n\n${body}` : line.title;
};

/**
 * The scope of work, as the web's page: what was quoted for the job, with no
 * prices, each line copyable so it can become a to-do or a message without
 * being typed again. With `scope.update` its lines are added, changed and
 * taken off here, and the changes under them say who did what, and what a
 * line said before.
 */
export default function ScopeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations();
  const errorText = useErrorText();
  const scope = useScope(id);
  const pull = usePullRefresh(() => scope.refetch());
  const job = useJob(id);
  const { remove } = useScopeWrites(id);
  const { choose, confirm } = useDialog();
  const [copiedAll, setCopiedAll] = useState(false);
  const spinner = useColor("muted-foreground");
  const canEdit = canOn(job.data, "scope.update");

  if (scope.isPending || job.isPending) return <CardsSkeleton count={4} />;
  if (!scope.data) return <Failed text={errorText(scope.error)} retry={() => scope.refetch()} retryLabel={t("mobile.retry")} />;

  const { items, history } = scope.data;

  const copyAll = async () => {
    await Clipboard.setStringAsync(items.map(asText).join("\n\n---\n\n"));
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
  };

  const options = async (line: Line) => {
    const picked = await choose({
      title: line.title,
      options: [
        { value: "copy" as const, label: t("jobs.scope.copy"), icon: Copy },
        ...(canEdit
          ? [
              { value: "edit" as const, label: t("jobs.scope.edit"), icon: Pencil },
              { value: "delete" as const, label: t("jobs.scope.delete"), icon: Trash2, destructive: true },
            ]
          : []),
      ],
      cancelLabel: t("mobile.attach.cancel"),
    });
    if (picked === "copy") await Clipboard.setStringAsync(asText(line));
    if (picked === "edit") router.push({ pathname: "/jobs/[id]/scope-lines/[itemId]", params: { id, itemId: line.id } });
    if (picked === "delete") {
      const yes = await confirm({
        title: t("jobs.scope.deleteTitle", { title: line.title }),
        body: t("jobs.scope.deleteBody"),
        confirmLabel: t("jobs.scope.delete"),
        cancelLabel: t("mobile.attach.cancel"),
        destructive: true,
      });
      if (yes) remove.mutate(line.id);
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <HeaderButtons>
              {items.length ? (
                <HeaderButton
                  icon={copiedAll ? Check : Copy}
                  label={t(copiedAll ? "jobs.scope.copied" : "jobs.scope.copyAll")}
                  onPress={() => void copyAll()}
                />
              ) : null}
              {canEdit ? (
                <HeaderButton
                  icon={Plus}
                  label={t("jobs.scope.add")}
                  onPress={() => router.push({ pathname: "/jobs/[id]/scope-lines/new", params: { id } })}
                />
              ) : null}
            </HeaderButtons>
          ),
        }}
      />
      <ScrollView
        contentContainerClassName="grow gap-section px-gutter pb-section pt-stack"
        refreshControl={<RefreshControl {...pull} tintColor={spinner} />}
      >
        {items.length === 0 ? (
          <Empty text={t(canEdit ? "jobs.scope.emptyEditable" : "jobs.scope.empty")} />
        ) : (
          <View className="gap-stack-loose">
            <Text className="text-callout text-muted-foreground">{t(canEdit ? "jobs.scope.introEditable" : "jobs.scope.intro")}</Text>
            <ErrorText>{remove.error ? errorText(remove.error) : null}</ErrorText>
            {items.map((line, index) => (
              <LineCard key={line.id} line={line} number={index + 1} onOptions={() => void options(line)} />
            ))}
          </View>
        )}
        {history.length ? <History history={history} /> : null}
      </ScrollView>
    </>
  );
}

function LineCard({ line, number, onOptions }: { line: Line; number: number; onOptions: () => void }) {
  const t = useTranslations("jobs.scope");
  const muted = useColor("muted-foreground");
  const when = useWhen();

  return (
    <View className="gap-2 rounded-xl border border-muted bg-card py-3 pl-card-pad" style={cardShadow}>
      <View className="flex-row items-start gap-2">
        <Text className="pt-0.5 text-callout tabular-nums text-muted-foreground">{number}.</Text>
        <Text className="flex-1 pt-0.5 text-headline text-card-foreground">{line.title}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("edit")}
          onPress={onOptions}
          hitSlop={8}
          className="-my-2 size-11 items-center justify-center"
        >
          <Ellipsis size={20} color={muted} />
        </Pressable>
      </View>
      {line.body ? (
        <View className="pr-card-pad">
          <RichText html={line.body} />
        </View>
      ) : null}
      {line.editedAt ? (
        <Text className="pr-card-pad text-footnote text-muted-foreground">
          {t("editedBy", { person: line.editedBy?.name ?? line.editedBy?.email ?? t("someone"), date: when(line.editedAt) })}
        </Text>
      ) : null}
    </View>
  );
}

/** Every hand on the scope, newest first: who, what, when — and what a line said before it changed or went. */
function History({ history }: { history: Scope["history"] }) {
  const t = useTranslations("jobs.scope");
  const when = useWhen();
  const line = (snapshot: { title: string; text: string }) => (snapshot.text ? `${snapshot.title} — ${snapshot.text}` : snapshot.title);

  return (
    <View className="gap-stack-loose border-t border-border pt-section">
      <Text accessibilityRole="header" className="text-title-3 text-foreground">
        {t("history")}
      </Text>
      {history.map((change) => (
        <View key={change.id} className="gap-1">
          <Text className="text-callout text-foreground">
            <Text className="font-medium">
              {t("historyLine", {
                person: change.author?.name ?? change.author?.email ?? t("someone"),
                kind: change.kind,
                title: (change.after ?? change.before)?.title ?? "",
              })}
            </Text>
            <Text className="text-muted-foreground"> · {when(change.createdAt)}</Text>
          </Text>
          {change.kind !== "ADDED" && change.before ? (
            <Text className="text-footnote text-muted-foreground line-through" numberOfLines={4}>
              {line(change.before)}
            </Text>
          ) : null}
          {change.kind === "EDITED" && change.after ? (
            <Text className="text-footnote text-muted-foreground" numberOfLines={4}>
              {line(change.after)}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

/** A moment on the company's clock, as the web's history writes it. */
function useWhen() {
  const { data: me } = useMe();
  const format = new Intl.DateTimeFormat(me?.company.formatLocale ?? "en-NZ", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: me?.company.timezone ?? "UTC",
  });
  return (iso: string) => format.format(new Date(iso));
}
