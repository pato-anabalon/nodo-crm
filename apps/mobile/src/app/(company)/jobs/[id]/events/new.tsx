import { dayIn } from "@nodo/core/jobs/timeline";
import { useLocalSearchParams } from "expo-router";
import { useTranslations } from "use-intl";
import { FormSkeleton } from "@/components/skeleton";
import { EventForm } from "@/components/event-form";
import { Failed } from "@/components/screen";
import { useErrorText } from "@/lib/errors";
import { useJob, useMe } from "@/lib/queries";

/** A new event, on today unless the agenda said which day; all day until said otherwise. */
export default function NewEvent() {
  const { id, day } = useLocalSearchParams<{ id: string; day?: string }>();
  const t = useTranslations();
  const errorText = useErrorText();
  const job = useJob(id);
  const { data: me } = useMe();

  if (job.isPending) return <FormSkeleton fields={5} />;
  if (!job.data) return <Failed text={errorText(job.error)} retry={() => job.refetch()} retryLabel={t("mobile.retry")} />;

  return (
    <EventForm
      jobId={id}
      initial={{
        title: "",
        notes: "",
        allDay: true,
        startsOn: day ?? dayIn(new Date(), me?.company.timezone ?? "UTC"),
        endsOn: null,
        startTime: "08:00",
        endTime: "09:00",
        milestone: false,
        participantIds: [],
      }}
      members={job.data.job.members}
      submitLabel={t("jobs.schedule.addEvent")}
    />
  );
}
