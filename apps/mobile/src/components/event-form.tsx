import { router } from "expo-router";
import { useState } from "react";
import { Switch, View } from "react-native";
import { Text } from "@/components/text";
import { useTranslations } from "use-intl";
import { useColor } from "@/lib/brand";
import { useErrorText, useFieldError } from "@/lib/errors";
import { useMe, useSaveEvent, type EventInput } from "@/lib/queries";
import { endBoundByStart, settleTimes } from "@/lib/times";
import type { Person } from "@/lib/types";
import { Button } from "./button";
import { DateField, TimeField } from "./date-field";
import { Field } from "./field";
import { FormScroll } from "./form-scroll";
import { ErrorText } from "./screen";
import { PeoplePicker } from "./todo-form";

export type EventFormValues = Omit<EventInput, "notes"> & { notes: string };

/**
 * Adding an event or changing one, as the web's form: what, all day or from
 * when to when on the company's clocks, whether it is a milestone, who's
 * involved and the notes. A blank end day is the start day — most events
 * are one. Notes are sent only when they changed, so fixing a time from the
 * phone doesn't flatten notes formatted on the web.
 */
export function EventForm({
  jobId,
  eventId,
  initial,
  members,
  notesFormatted = false,
  submitLabel,
}: {
  jobId: string;
  eventId?: string;
  initial: EventFormValues;
  members: Person[];
  notesFormatted?: boolean;
  submitLabel: string;
}) {
  const t = useTranslations();
  const errorText = useErrorText();
  const fieldError = useFieldError();
  const save = useSaveEvent(jobId);
  const { data: me } = useMe();
  const formatLocale = me?.company.formatLocale ?? "en-NZ";
  const [values, setValues] = useState(initial);
  // Every change goes through `settleTimes`, so an end time never sits before a start on the same day.
  const set = <K extends keyof EventFormValues>(key: K, value: EventFormValues[K]) =>
    setValues((current) => settleTimes({ ...current, [key]: value }));

  const submit = () => {
    const { notes, ...rest } = values;
    const body: EventInput = {
      ...rest,
      title: values.title.trim(),
      ...(!eventId || notes !== initial.notes ? { notes } : {}),
      startTime: values.allDay ? null : values.startTime,
      endTime: values.allDay ? null : values.endTime,
    };
    save.mutate(
      { eventId, values: body },
      { onSuccess: ({ id }) => (eventId ? router.back() : router.replace({ pathname: "/events/[id]", params: { id } })) },
    );
  };

  const titleError = fieldError(save.error, "title");
  const fieldErrors = ["endsOn", "startsOn", "startTime", "endTime", "notes"].some((key) => fieldError(save.error, key));

  return (
    <FormScroll contentContainerClassName="gap-section px-gutter pb-section pt-stack-loose">
      <View className="gap-stack-loose">
        <Field
          label={t("jobs.schedule.eventTitle")}
          value={values.title}
          onChangeText={(title) => set("title", title)}
          placeholder={t("jobs.schedule.eventTitlePlaceholder")}
          error={titleError}
          autoFocus={!eventId}
        />
        <Toggle label={t("jobs.schedule.allDay")} value={values.allDay} onChange={(allDay) => set("allDay", allDay)} />
        <DateField
          label={t("jobs.schedule.startsOn")}
          value={values.startsOn}
          clearable={false}
          onChange={(day) => {
            if (!day) return;
            // An end left before the new start would be refused; it goes back to "the same day".
            setValues((current) =>
              settleTimes({ ...current, startsOn: day, endsOn: current.endsOn && current.endsOn < day ? null : current.endsOn }),
            );
          }}
          formatLocale={formatLocale}
          error={fieldError(save.error, "startsOn")}
        />
        <View className="gap-1.5">
          <DateField
            label={t("jobs.schedule.endsOn")}
            value={values.endsOn}
            min={values.startsOn}
            onChange={(day) => set("endsOn", day)}
            formatLocale={formatLocale}
            error={fieldError(save.error, "endsOn")}
          />
          <Text className="text-footnote text-muted-foreground">{t("jobs.schedule.endHint")}</Text>
        </View>
        {values.allDay ? null : (
          <View className="flex-row gap-stack">
            <View className="flex-1">
              <TimeField
                label={t("jobs.schedule.startTime")}
                value={values.startTime}
                onChange={(time) => set("startTime", time)}
                formatLocale={formatLocale}
                error={fieldError(save.error, "startTime")}
              />
            </View>
            <View className="flex-1">
              <TimeField
                label={t("jobs.schedule.endTime")}
                value={values.endTime}
                min={endBoundByStart(values) ? values.startTime : null}
                onChange={(time) => set("endTime", time)}
                formatLocale={formatLocale}
                error={fieldError(save.error, "endTime")}
              />
            </View>
          </View>
        )}
        <Toggle
          label={t("jobs.schedule.milestone")}
          hint={t("jobs.schedule.milestoneHint")}
          value={values.milestone}
          onChange={(milestone) => set("milestone", milestone)}
        />
        <PeoplePicker
          label={t("jobs.schedule.participants")}
          members={members}
          selected={values.participantIds}
          onChange={(ids) => set("participantIds", ids)}
        />
        <View className="gap-1.5">
          <Field
            label={t("jobs.schedule.notes")}
            value={values.notes}
            onChangeText={(notes) => set("notes", notes)}
            placeholder={t("jobs.schedule.notesPlaceholder")}
            error={fieldError(save.error, "notes")}
            multiline
            textAlignVertical="top"
            className="min-h-28 rounded-lg border border-input bg-field px-4 py-3 text-body text-foreground"
          />
          {notesFormatted ? <Text className="text-footnote text-muted-foreground">{t("mobile.job.notesFormatted")}</Text> : null}
        </View>
      </View>
      <View className="gap-stack">
        {save.error && !titleError && !fieldErrors ? <ErrorText>{errorText(save.error)}</ErrorText> : null}
        <Button label={submitLabel} busy={save.isPending} disabled={!values.title.trim()} onPress={submit} />
      </View>
    </FormScroll>
  );
}

/** A yes or no with its label beside it, the whole row the target. */
function Toggle({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (value: boolean) => void }) {
  const on = useColor("primary");
  const off = useColor("muted");
  return (
    <View className="min-h-12 flex-row items-center gap-3">
      <View className="flex-1 gap-0.5">
        <Text className="text-body text-foreground">{label}</Text>
        {hint ? <Text className="text-footnote text-muted-foreground">{hint}</Text> : null}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: on, false: off }}
        thumbColor="#ffffff"
        ios_backgroundColor={off}
      />
    </View>
  );
}
