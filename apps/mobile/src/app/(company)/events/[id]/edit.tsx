import { useLocalSearchParams } from "expo-router";
import { useTranslations } from "use-intl";
import { FormSkeleton } from "@/components/skeleton";
import { EventForm } from "@/components/event-form";
import { Failed } from "@/components/screen";
import { useErrorText } from "@/lib/errors";
import { useEvent, useJob } from "@/lib/queries";
import { htmlToPlainText, isFormatted } from "@/lib/todos";

export default function EditEvent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations();
  const errorText = useErrorText();
  const event = useEvent(id);
  const job = useJob(event.data?.event.jobId ?? "");

  if (event.isPending || (event.data && job.isPending)) return <FormSkeleton fields={5} />;
  if (!event.data || !job.data) {
    return <Failed text={errorText(event.error ?? job.error)} retry={() => void Promise.all([event.refetch(), job.refetch()])} retryLabel={t("mobile.retry")} />;
  }

  const detail = event.data.event;
  return (
    <EventForm
      jobId={detail.jobId}
      eventId={detail.id}
      initial={{
        title: detail.title,
        notes: htmlToPlainText(detail.notes),
        allDay: detail.allDay,
        startsOn: detail.startsOn,
        endsOn: detail.endsOn === detail.startsOn ? null : detail.endsOn,
        startTime: detail.startTime ?? "08:00",
        endTime: detail.endTime ?? "09:00",
        milestone: detail.milestone,
        participantIds: detail.participants.map((person) => person.id),
      }}
      members={job.data.job.members}
      notesFormatted={isFormatted(detail.notes)}
      submitLabel={t("jobs.schedule.saveEvent")}
    />
  );
}
