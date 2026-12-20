import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useTranslations } from "use-intl";
import { FormSkeleton } from "@/components/skeleton";
import { Button } from "@/components/button";
import { DateField } from "@/components/date-field";
import { FormScroll } from "@/components/form-scroll";
import { ErrorText, Failed } from "@/components/screen";
import { useErrorText, useFieldError } from "@/lib/errors";
import { useJob, useJobWrites, useMe } from "@/lib/queries";

/** The job's plan, behind its own permission as on the web: a start and an end, either left open. */
export default function JobDates() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations();
  const errorText = useErrorText();
  const job = useJob(id);

  if (job.isPending) return <FormSkeleton fields={2} />;
  if (!job.data) return <Failed text={errorText(job.error)} retry={() => job.refetch()} retryLabel={t("mobile.retry")} />;
  return <DatesForm jobId={id} startsOn={job.data.job.startsOn} endsOn={job.data.job.endsOn} />;
}

function DatesForm({
  jobId,
  startsOn: initialStart,
  endsOn: initialEnd,
}: {
  jobId: string;
  startsOn: string | null;
  endsOn: string | null;
}) {
  const t = useTranslations();
  const errorText = useErrorText();
  const fieldError = useFieldError();
  const { dates } = useJobWrites(jobId);
  const { data: me } = useMe();
  const formatLocale = me?.company.formatLocale ?? "en-NZ";
  const [startsOn, setStartsOn] = useState(initialStart);
  const [endsOn, setEndsOn] = useState(initialEnd);
  const endError = fieldError(dates.error, "endsOn");

  const submit = () => {
    if (startsOn === initialStart && endsOn === initialEnd) return router.back();
    dates.mutate({ startsOn, endsOn }, { onSuccess: () => router.back() });
  };

  return (
    <FormScroll contentContainerClassName="gap-section px-gutter pb-section pt-stack-loose">
      <View className="gap-stack-loose">
        <DateField
          label={t("jobs.fields.startsOn")}
          value={startsOn}
          // An end left before the new start would be refused; it goes.
          onChange={(day) => {
            setStartsOn(day);
            if (day && endsOn && endsOn < day) setEndsOn(null);
          }}
          formatLocale={formatLocale}
        />
        <DateField
          label={t("jobs.fields.endsOn")}
          value={endsOn}
          min={startsOn}
          onChange={setEndsOn}
          formatLocale={formatLocale}
          error={endError}
        />
      </View>
      <View className="gap-stack">
        {dates.error && !endError ? <ErrorText>{errorText(dates.error)}</ErrorText> : null}
        <Button label={t("common.saveChanges")} busy={dates.isPending} onPress={submit} />
      </View>
    </FormScroll>
  );
}
