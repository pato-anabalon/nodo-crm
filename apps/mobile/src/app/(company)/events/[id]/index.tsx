import { router, Stack, useLocalSearchParams } from "expo-router";
import { Diamond, Ellipsis, Pencil, Trash2 } from "lucide-react-native";
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View } from "react-native";
import { Text } from "@/components/text";
import { DetailSkeleton } from "@/components/skeleton";
import { useTranslations } from "use-intl";
import { Avatar, personName } from "@/components/avatars";
import { Badge } from "@/components/badge";
import { CommentComposer, Comments, useThread } from "@/components/comments";
import { useDialog } from "@/components/dialog";
import { RichText } from "@/components/rich-text";
import { ErrorText, Failed, HeaderButton } from "@/components/screen";
import { useColor } from "@/lib/brand";
import { useErrorText } from "@/lib/errors";
import { formatDay, formatTime } from "@/lib/format";
import { canOn, useAddEventComment, useDeleteEvent, useEvent, useJob, useMe } from "@/lib/queries";
import { usePullRefresh } from "@/lib/pull-refresh";
import type { EventDetail } from "@/lib/types";
import { cardShadow } from "@/lib/surface";

/**
 * One event, as the web's event page: when, who's involved, its notes and its
 * conversation. Editing and deleting it are in the header's menu.
 */
export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations();
  const errorText = useErrorText();
  const event = useEvent(id);
  const pull = usePullRefresh(() => event.refetch());
  const jobId = event.data?.event.jobId ?? "";
  const job = useJob(jobId);
  const remove = useDeleteEvent(jobId);
  const addComment = useAddEventComment(id, jobId);
  const thread = useThread([["event", id], ["job", jobId, "schedule"]]);
  const { choose, confirm } = useDialog();
  const spinner = useColor("muted-foreground");
  const icon = useColor("brand-ink");

  if (event.isPending || (event.data && job.isPending)) return <DetailSkeleton />;
  if (!event.data) return <Failed text={errorText(event.error)} retry={() => event.refetch()} retryLabel={t("mobile.retry")} />;

  const detail = event.data.event;
  const canEdit = canOn(job.data, "schedule.update");
  const canDelete = canOn(job.data, "schedule.delete");

  const menu = async () => {
    const picked = await choose({
      title: detail.title,
      options: [
        ...(canEdit ? [{ value: "edit" as const, label: t("jobs.schedule.editEvent"), icon: Pencil }] : []),
        ...(canDelete ? [{ value: "delete" as const, label: t("jobs.schedule.delete"), icon: Trash2, destructive: true }] : []),
      ],
      cancelLabel: t("mobile.attach.cancel"),
    });
    if (picked === "edit") router.push({ pathname: "/events/[id]/edit", params: { id } });
    if (picked === "delete") {
      const yes = await confirm({
        title: t("jobs.schedule.deleteTitle", { title: detail.title }),
        body: t("jobs.schedule.deleteBody"),
        confirmLabel: t("jobs.schedule.delete"),
        cancelLabel: t("mobile.attach.cancel"),
        destructive: true,
      });
      if (yes) remove.mutate(detail.id, { onSuccess: () => router.back() });
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerRight:
            canEdit || canDelete ? () => <HeaderButton icon={Ellipsis} label={t("mobile.todos.more")} onPress={() => void menu()} /> : undefined,
        }}
      />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={100} className="flex-1">
        <ScrollView
          contentContainerClassName="gap-section px-gutter pb-section pt-stack"
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl {...pull} tintColor={spinner} />}
        >
          <View className="gap-2">
            {detail.milestone ? (
              <View className="flex-row items-center gap-1.5">
                <Diamond size={14} color={icon} />
                <Badge tone="info">{t("jobs.schedule.milestone")}</Badge>
              </View>
            ) : null}
            <Text accessibilityRole="header" className="text-title-2 text-foreground">
              {detail.title}
            </Text>
          </View>
          <ErrorText>{remove.error ? errorText(remove.error) : null}</ErrorText>
          <Facts event={detail} />
          {detail.notes ? <RichText html={detail.notes} /> : null}
          <Comments comments={detail.comments} thread={thread} />
        </ScrollView>
        {canOn(job.data, "comments.create") || thread.editing ? <CommentComposer jobId={jobId} send={addComment} thread={thread} /> : null}
      </KeyboardAvoidingView>
    </>
  );
}

/** When and who, and who put it there — the web's sidebar, stacked. */
function Facts({ event }: { event: EventDetail }) {
  const t = useTranslations("jobs");
  const { data: me } = useMe();
  const formatLocale = me?.company.formatLocale ?? "en-NZ";
  const timeZone = me?.company.timezone ?? "UTC";
  const days =
    event.endsOn === event.startsOn
      ? formatDay(event.startsOn, formatLocale)
      : t("dateRange", { start: formatDay(event.startsOn, formatLocale), end: formatDay(event.endsOn, formatLocale) });
  const hours =
    event.allDay || !event.startsAt || !event.endsAt
      ? t("schedule.allDay")
      : `${formatTime(event.startsAt, formatLocale, timeZone)} – ${formatTime(event.endsAt, formatLocale, timeZone)}`;
  const added = new Intl.DateTimeFormat(formatLocale, { day: "numeric", month: "short", timeZone }).format(new Date(event.createdAt));

  return (
    <View className="gap-stack-loose rounded-xl border border-muted bg-card p-card-pad" style={cardShadow}>
      <View className="gap-1">
        <Text className="text-label text-muted-foreground">{t("schedule.when")}</Text>
        <Text className="text-callout text-card-foreground">{`${days} · ${hours}`}</Text>
      </View>
      <View className="gap-1">
        <Text className="text-label text-muted-foreground">{t("schedule.participants")}</Text>
        {event.participants.length ? (
          <View className="gap-1.5">
            {event.participants.map((person) => (
              <View key={person.id} className="flex-row items-center gap-2">
                <Avatar person={person} size={24} />
                <Text className="text-callout text-card-foreground">{personName(person)}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text className="text-callout text-muted-foreground">{t("schedule.noParticipants")}</Text>
        )}
      </View>
      <Text className="text-footnote text-muted-foreground">
        {t("schedule.addedBy", { name: personName(event.createdBy, t("schedule.someone")), when: added })}
      </Text>
    </View>
  );
}
