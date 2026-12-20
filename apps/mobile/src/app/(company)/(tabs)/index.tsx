import { Link, Redirect } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import { useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { Text } from "@/components/text";
import { CardsSkeleton } from "@/components/skeleton";
import { useTranslations } from "use-intl";
import { Empty, Failed, Screen } from "@/components/screen";
import { useColor } from "@/lib/brand";
import { useErrorText } from "@/lib/errors";
import { formatDay } from "@/lib/format";
import { can, useJobs, useMe } from "@/lib/queries";
import { usePullRefresh } from "@/lib/pull-refresh";
import type { JobSummary } from "@/lib/types";
import { cardShadow } from "@/lib/surface";
import { Badge } from "@/components/badge";
import { JOB_STATUS_TONE } from "@/lib/job-status";
import { Segmented } from "@/components/segmented";

/**
 * The jobs this person can see, in progress or done, each opening the job.
 */
export default function Jobs() {
  const t = useTranslations();
  const errorText = useErrorText();
  const [show, setShow] = useState<"active" | "done">("active");
  const { data: me } = useMe();
  const jobs = useJobs(show);
  const pull = usePullRefresh(() => jobs.refetch());
  const spinner = useColor("muted-foreground");

  // A profile without the jobs tool never sees this tab; the bell is where it lands.
  if (me && !can(me, "jobs.read")) return <Redirect href="/notifications" />;

  return (
    <Screen edges={["top"]}>
      <View className="gap-stack-loose px-gutter pb-stack pt-stack-loose">
        <Text accessibilityRole="header" className="text-title-1 text-foreground">
          {t("jobs.title")}
        </Text>
        <Segmented
          value={show}
          onChange={setShow}
          options={[
            { value: "active", label: t("mobile.jobsList.showActive") },
            { value: "done", label: t("mobile.jobsList.showDone") },
          ]}
        />
      </View>
      {jobs.isPending ? (
        <CardsSkeleton />
      ) : jobs.isError && !jobs.data ? (
        <Failed text={errorText(jobs.error)} retry={() => jobs.refetch()} retryLabel={t("mobile.retry")} />
      ) : (
        <FlatList
          data={jobs.data?.jobs ?? []}
          keyExtractor={(job) => job.id}
          contentContainerClassName="grow gap-stack px-gutter pb-section"
          refreshControl={<RefreshControl {...pull} tintColor={spinner} />}
          ListEmptyComponent={<Empty text={t(show === "active" ? "mobile.jobsList.empty" : "jobs.emptyDone")} />}
          renderItem={({ item }) => <JobRow job={item} formatLocale={me?.company.formatLocale ?? "en-NZ"} />}
        />
      )}
    </Screen>
  );
}

function JobRow({ job, formatLocale }: { job: JobSummary; formatLocale: string }) {
  const t = useTranslations("jobs");
  const chevron = useColor("muted-foreground");
  const start = job.startsOn ? formatDay(job.startsOn, formatLocale) : null;
  const end = job.endsOn ? formatDay(job.endsOn, formatLocale) : null;
  const dates =
    start && end ? t("dateRange", { start, end }) : start ? t("startsOnly", { start }) : end ? t("endsOnly", { end }) : t("noDates");

  return (
    <Link href={{ pathname: "/jobs/[id]", params: { id: job.id } }} asChild>
      <Pressable
        accessibilityRole="button"
        className="flex-row items-center gap-3 rounded-xl border border-muted bg-card py-3 pl-card-pad pr-3 active:opacity-80"
        style={cardShadow}
      >
        <View className="flex-1 gap-1">
          <Text className="text-headline text-card-foreground" numberOfLines={2}>
            {job.name}
          </Text>
          <View className="flex-row flex-wrap items-center gap-2">
            {job.status !== "ACTIVE" ? <Badge tone={JOB_STATUS_TONE[job.status]}>{t(`status.${job.status}`)}</Badge> : null}
            <Text className="text-footnote text-muted-foreground">{dates}</Text>
          </View>
        </View>
        <ChevronRight size={20} color={chevron} />
      </Pressable>
    </Link>
  );
}
