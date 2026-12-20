import { Image } from "expo-image";
import { Link, router, Stack, useLocalSearchParams } from "expo-router";
import {
  Archive,
  Briefcase,
  CalendarDays,
  CalendarRange,
  ChevronRight,
  CircleCheckBig,
  CirclePause,
  CirclePlay,
  Ellipsis,
  LockOpen,
  Pencil,
  ClipboardList,
  ExternalLink,
  FolderOpen,
  ListChecks,
  Lock,
  MapPin,
  Megaphone,
  MessagesSquare,
  type LucideIcon,
} from "lucide-react-native";
import { Linking, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Text } from "@/components/text";
import { BrandedLoader, ListSkeleton } from "@/components/skeleton";
import { googleMapsUrl } from "@nodo/core/maps-link";
import { useTranslations } from "use-intl";
import { Avatar, AvatarStack } from "@/components/avatars";
import { useDialog } from "@/components/dialog";
import { ErrorText, Failed, HeaderButton } from "@/components/screen";
import { useColor } from "@/lib/brand";
import { useErrorText } from "@/lib/errors";
import { formatDayHeading, formatTime } from "@/lib/format";
import { canOn, useActivity, useJob, useJobWrites, useMe, useTodoLists } from "@/lib/queries";
import { usePullRefresh } from "@/lib/pull-refresh";
import { timelineDays, useTimeline } from "@/lib/timeline";
import type { ActivityRow, JobDetail } from "@/lib/types";
import { brandWash, cardShadow } from "@/lib/surface";
import { Badge } from "@/components/badge";
import { JOB_STATUS_TONE } from "@/lib/job-status";

/**
 * A job: what it is and when, who is on it, the tools this profile may open,
 * and what happened lately — the web's job page on a phone. The header's
 * menu manages the job itself, each act offered only to the profile whose
 * permission it is: its fields, its dates, its status, finishing it and
 * reopening it.
 */
export default function JobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations();
  const errorText = useErrorText();
  const job = useJob(id);
  const pull = usePullRefresh(() => job.refetch());
  const { data: me } = useMe();
  const spinner = useColor("muted-foreground");
  const formatLocale = me?.company.formatLocale ?? "en-NZ";

  if (job.isPending) return <BrandedLoader icon={Briefcase} title={t("jobs.loading.title")} subtitle={t("jobs.loading.subtitle")} />;
  if (!job.data) return <Failed text={errorText(job.error)} retry={() => job.refetch()} retryLabel={t("mobile.retry")} />;

  return (
    <ScrollView
      contentContainerClassName="gap-section px-gutter pb-section pt-stack"
      refreshControl={<RefreshControl {...pull} tintColor={spinner} />}
    >
      <JobMenu detail={job.data} />
      <Header detail={job.data} formatLocale={formatLocale} />
      <Tools detail={job.data} />
      {canOn(job.data, "jobs.read") ? (
        <Activity detail={job.data} formatLocale={formatLocale} timeZone={me?.company.timezone ?? "UTC"} />
      ) : null}
    </ScrollView>
  );
}

/** The header's ⋯: what this profile may do to the job itself, and nothing it may not. */
function JobMenu({ detail }: { detail: JobDetail }) {
  const t = useTranslations();
  const errorText = useErrorText();
  const { job } = detail;
  const writes = useJobWrites(job.id);
  const { choose, confirm } = useDialog();
  const can = (permission: string) => canOn(detail, permission);
  // A finished job keeps only the way out; the server has taken the rest off already.
  const statuses = (["ACTIVE", "ON_HOLD", "ARCHIVED"] as const).filter((status) => status !== job.status);
  const STATUS_ICON = { ACTIVE: CirclePlay, ON_HOLD: CirclePause, ARCHIVED: Archive } as const;

  const options = [
    ...(can("jobs.update") ? [{ value: "edit", label: t("jobs.edit"), icon: Pencil }] : []),
    ...(can("jobs.dates") ? [{ value: "dates", label: t("jobs.dates"), icon: CalendarRange }] : []),
    ...(can("jobs.update")
      ? statuses.map((status) => ({ value: status, label: t(`jobs.status.${status}`), icon: STATUS_ICON[status] }))
      : []),
    ...(can("jobs.finish") && !job.closed ? [{ value: "finish", label: t("jobs.closed.finish"), icon: CircleCheckBig }] : []),
    ...(can("jobs.reopen") && job.closed ? [{ value: "reopen", label: t("jobs.closed.reopen"), icon: LockOpen }] : []),
  ];
  const failed = [writes.status, writes.finish, writes.reopen].find((write) => write.error);

  const open = async () => {
    const picked = await choose({ title: job.name, options, cancelLabel: t("mobile.attach.cancel") });
    if (picked === "edit") router.push({ pathname: "/jobs/[id]/edit", params: { id: job.id } });
    if (picked === "dates") router.push({ pathname: "/jobs/[id]/dates", params: { id: job.id } });
    if (picked === "ACTIVE" || picked === "ON_HOLD" || picked === "ARCHIVED") writes.status.mutate(picked);
    if (picked === "finish") {
      const yes = await confirm({
        title: t("jobs.closed.finishTitle", { name: job.name }),
        body: t("jobs.closed.finishBody"),
        confirmLabel: t("jobs.closed.finish"),
        cancelLabel: t("mobile.attach.cancel"),
        destructive: true,
      });
      if (yes) writes.finish.mutate();
    }
    if (picked === "reopen") {
      const yes = await confirm({
        title: t("jobs.closed.reopenTitle", { name: job.name }),
        body: t("jobs.closed.reopenBody"),
        confirmLabel: t("jobs.closed.reopen"),
        cancelLabel: t("mobile.attach.cancel"),
      });
      if (yes) writes.reopen.mutate();
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: options.length
            ? () => <HeaderButton icon={Ellipsis} label={t("mobile.todos.more")} onPress={() => void open()} />
            : undefined,
        }}
      />
      {failed?.error ? <ErrorText>{errorText(failed.error)}</ErrorText> : null}
    </>
  );
}

function Header({ detail, formatLocale }: { detail: JobDetail; formatLocale: string }) {
  const t = useTranslations();
  const { job } = detail;
  const { dates } = useTimeline(job.members, formatLocale);
  const chevron = useColor("muted-foreground");

  return (
    <View className="gap-stack-loose">
      <View className="gap-1">
        <Text accessibilityRole="header" className="text-title-2 text-foreground">
          {job.name}
        </Text>
        <View className="flex-row flex-wrap items-center gap-2">
          {job.status !== "ACTIVE" ? <Badge tone={JOB_STATUS_TONE[job.status]}>{t(`jobs.status.${job.status}`)}</Badge> : null}
          <Text className="text-callout text-muted-foreground">{dates(job.startsOn, job.endsOn)}</Text>
        </View>
      </View>
      {job.address || job.site ? <Place address={job.address} site={job.site} /> : null}
      {job.closed ? (
        <View className="rounded-xl bg-muted px-card-pad py-3">
          <Text className="text-callout text-foreground">{t("mobile.job.closed")}</Text>
        </View>
      ) : null}
      {/* Who is on it, opening the people: who follows, and adding or taking off with `jobs.members`. */}
      <Link href={{ pathname: "/jobs/[id]/people", params: { id: job.id } }} asChild>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("jobs.people.title")}
          className="flex-row items-center gap-3 active:opacity-70"
        >
          {job.members.length ? <AvatarStack people={job.members} max={6} size={32} /> : null}
          <Text className="flex-1 text-callout font-medium text-brand-ink">{t("jobs.people.title")}</Text>
          <ChevronRight size={18} color={chevron} />
        </Pressable>
      </Link>
    </View>
  );
}

/**
 * Where the job is, and the way there: with a pin, the address and the
 * button open Google Maps — the app with directions, or the browser without
 * it — by the pin's coordinates, which are where the site really is.
 */
function Place({ address, site }: { address: string | null; site: JobDetail["job"]["site"] }) {
  const t = useTranslations("jobs.location");
  const pin = useColor("muted-foreground");
  const ink = useColor("brand-ink");
  const open = site ? () => void Linking.openURL(googleMapsUrl(site)) : undefined;

  return (
    <View className="gap-stack">
      {address ? (
        <Pressable accessibilityRole={open ? "link" : undefined} disabled={!open} onPress={open} className="flex-row items-start gap-2">
          <MapPin size={16} color={pin} style={{ marginTop: 2 }} />
          <Text className="flex-1 text-callout text-foreground">{address}</Text>
        </Pressable>
      ) : null}
      {open ? (
        <Pressable
          accessibilityRole="link"
          onPress={open}
          className="min-h-11 flex-row items-center gap-2 self-start rounded-lg border border-muted bg-card px-4"
          style={cardShadow}
        >
          <ExternalLink size={18} color={ink} />
          <Text className="text-callout font-semibold text-brand-ink">{t("openInMaps")}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Only the tools this profile reads; the rest arrive as their screens do. */
function Tools({ detail }: { detail: JobDetail }) {
  const t = useTranslations("jobs");
  const readsTodos = canOn(detail, "todos.read");
  const todos = useTodoLists(readsTodos ? detail.job.id : "");
  const open = todos.data?.lists.reduce((sum, list) => sum + list.open.length, 0);
  const params = { id: detail.job.id };

  // Basecamp's order, which the people moving over already know.
  const rows = [
    canOn(detail, "messages.read") ? (
      <ToolRow key="board" href={{ pathname: "/jobs/[id]/board", params }} icon={Megaphone} title={t("board.title")} />
    ) : null,
    readsTodos ? (
      <ToolRow
        key="todos"
        href={{ pathname: "/jobs/[id]/todos", params }}
        icon={ListChecks}
        title={t("todos.title")}
        detail={open === undefined ? undefined : t("todos.openCount", { count: open })}
      />
    ) : null,
    canOn(detail, "scope.read") ? (
      <ToolRow key="scope" href={{ pathname: "/jobs/[id]/scope", params }} icon={ClipboardList} title={t("scope.title")} />
    ) : null,
    canOn(detail, "files.read") ? (
      <ToolRow key="files" href={{ pathname: "/jobs/[id]/files", params }} icon={FolderOpen} title={t("files.title")} />
    ) : null,
    canOn(detail, "chat.read") ? (
      <ToolRow key="chat" href={{ pathname: "/jobs/[id]/chat", params }} icon={MessagesSquare} title={t("chat.title")} />
    ) : null,
    canOn(detail, "schedule.read") ? (
      <ToolRow key="schedule" href={{ pathname: "/jobs/[id]/schedule", params }} icon={CalendarDays} title={t("schedule.title")} />
    ) : null,
    // Last, and apart: what the office keeps from the crew.
    canOn(detail, "confidential.read") ? (
      <ToolRow
        key="confidential"
        href={{ pathname: "/jobs/[id]/confidential", params }}
        icon={Lock}
        title={t("board.confidential.title")}
      />
    ) : null,
  ].filter((row) => row !== null);

  if (rows.length === 0) return null;

  return (
    <View className="overflow-hidden rounded-xl border border-muted bg-card" style={cardShadow}>
      {rows.map((row, index) => (
        <View key={row.key} className={index ? "border-t border-border" : ""}>
          {row}
        </View>
      ))}
    </View>
  );
}

function ToolRow({
  href,
  icon: Icon,
  title,
  detail,
}: {
  href: Parameters<typeof Link>[0]["href"];
  icon: LucideIcon;
  title: string;
  detail?: string;
}) {
  const chevron = useColor("muted-foreground");
  const ink = useColor("brand-ink");
  // The web's tool chip: the icon on a wash of the company's colour.
  const chip = brandWash(useColor("primary"))?.backgroundColor;
  return (
    <Link href={href} asChild>
      <Pressable accessibilityRole="button" className="min-h-16 flex-row items-center gap-3 px-card-pad py-3 active:bg-muted">
        <View className="size-10 items-center justify-center rounded-lg bg-muted" style={chip ? { backgroundColor: chip } : undefined}>
          <Icon size={20} color={ink} />
        </View>
        <View className="flex-1 gap-0.5">
          <Text className="text-headline text-card-foreground">{title}</Text>
          {detail ? <Text className="text-footnote text-muted-foreground">{detail}</Text> : null}
        </View>
        <ChevronRight size={20} color={chevron} />
      </Pressable>
    </Link>
  );
}

function Activity({ detail, formatLocale, timeZone }: { detail: JobDetail; formatLocale: string; timeZone: string }) {
  const t = useTranslations("jobs.timeline");
  const activity = useActivity(detail.job.id);
  const { describe } = useTimeline(detail.job.members, formatLocale);
  const days = timelineDays(activity.data?.activity ?? [], timeZone);

  return (
    <View className="gap-stack-loose">
      <Text accessibilityRole="header" className="text-title-3 text-foreground">
        {t("title")}
      </Text>
      {activity.isPending ? (
        <ListSkeleton rows={3} leading="avatar" inset={false} />
      ) : days.length === 0 ? (
        <Text className="text-callout text-muted-foreground">{t("empty")}</Text>
      ) : (
        days.map((day) => (
          <View key={day.day} className="gap-stack">
            {/* The silence between days said out loud, as on the web. */}
            {day.quietBefore > 0 ? (
              <Text className="text-footnote italic text-muted-foreground">{t("quiet", { days: day.quietBefore })}</Text>
            ) : null}
            <Text className="text-label text-muted-foreground">{formatDayHeading(day.day, formatLocale)}</Text>
            <View className="gap-stack-loose rounded-xl border border-muted bg-card p-card-pad" style={cardShadow}>
              {day.entries.map(({ row }) => (
                <Line key={row.id} row={row} text={describe(row)} time={formatTime(row.createdAt, formatLocale, timeZone)} />
              ))}
            </View>
          </View>
        ))
      )}
    </View>
  );
}

function Line({ row, text, time }: { row: ActivityRow; text: string; time: string }) {
  return (
    <View className="flex-row gap-3">
      {row.actor ? <Avatar person={row.actor} size={28} /> : <View className="size-7" />}
      <View className="flex-1 gap-1.5">
        <Text className="text-callout text-card-foreground">{text}</Text>
        {row.thumbnails.length ? (
          <View className="flex-row flex-wrap gap-1.5">
            {row.thumbnails.map((url) => (
              <Image key={url} source={url} style={{ width: 56, height: 56, borderRadius: 6 }} contentFit="cover" />
            ))}
          </View>
        ) : null}
        <Text className="text-caption text-muted-foreground">{time}</Text>
      </View>
    </View>
  );
}
