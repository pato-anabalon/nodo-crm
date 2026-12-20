import { JOB_COLOURS } from "@nodo/core/jobs/colours";
import { router, useLocalSearchParams } from "expo-router";
import { Check } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { useTranslations } from "use-intl";
import { Button } from "@/components/button";
import { Field } from "@/components/field";
import { FormScroll } from "@/components/form-scroll";
import { ErrorText, Failed } from "@/components/screen";
import { Text } from "@/components/text";
import { FormSkeleton } from "@/components/skeleton";
import { useErrorText, useFieldError } from "@/lib/errors";
import { useJob, useJobWrites } from "@/lib/queries";

type Values = { name: string; address: string; description: string; color: string | null };

/**
 * The job's own fields, as the web's edit form: its name, where it is, what
 * it is, and its colour on the Lineup. Only what changed is sent; a changed
 * address is read onto the map by the server, as from the web.
 */
export default function EditJob() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations();
  const errorText = useErrorText();
  const job = useJob(id);

  if (job.isPending) return <FormSkeleton fields={4} />;
  if (!job.data) return <Failed text={errorText(job.error)} retry={() => job.refetch()} retryLabel={t("mobile.retry")} />;

  const { name, address, description, color } = job.data.job;
  return <JobForm jobId={id} initial={{ name, address: address ?? "", description: description ?? "", color }} />;
}

function JobForm({ jobId, initial }: { jobId: string; initial: Values }) {
  const t = useTranslations();
  const errorText = useErrorText();
  const fieldError = useFieldError();
  const { update } = useJobWrites(jobId);
  const [values, setValues] = useState(initial);
  const set = <K extends keyof Values>(key: K, value: Values[K]) => setValues((current) => ({ ...current, [key]: value }));

  const submit = () => {
    const changed = (Object.keys(values) as (keyof Values)[]).filter((key) => values[key] !== initial[key]);
    if (changed.length === 0) return router.back();
    update.mutate(Object.fromEntries(changed.map((key) => [key, values[key]])), { onSuccess: () => router.back() });
  };

  const nameError = fieldError(update.error, "name");

  return (
    <FormScroll contentContainerClassName="gap-section px-gutter pb-section pt-stack-loose">
      <View className="gap-stack-loose">
        <Field label={t("jobs.fields.name")} value={values.name} onChangeText={(name) => set("name", name)} error={nameError} />
        <Field
          label={t("jobs.fields.address")}
          value={values.address}
          onChangeText={(address) => set("address", address)}
          error={fieldError(update.error, "address")}
        />
        <Field
          label={t("jobs.fields.description")}
          value={values.description}
          onChangeText={(description) => set("description", description)}
          error={fieldError(update.error, "description")}
          multiline
          textAlignVertical="top"
          className="min-h-28 rounded-lg border border-input bg-field px-4 py-3 text-body text-foreground"
        />
        <Colours value={values.color} onChange={(color) => set("color", color)} />
      </View>
      <View className="gap-stack">
        {update.error && !nameError ? <ErrorText>{errorText(update.error)}</ErrorText> : null}
        <Button label={t("common.saveChanges")} busy={update.isPending} disabled={values.name.trim().length < 2} onPress={submit} />
      </View>
    </FormScroll>
  );
}

/** The Lineup's palette, or automatic — a colour worked out from the job, the same every time. */
function Colours({ value, onChange }: { value: string | null; onChange: (color: string | null) => void }) {
  const t = useTranslations("jobs.fields");
  const options: (string | null)[] = [null, ...JOB_COLOURS];

  return (
    <View className="gap-1.5">
      <Text className="text-footnote font-medium text-foreground">{t("colour")}</Text>
      <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
        {options.map((colour, index) => {
          const on = colour === value;
          return (
            <Pressable
              key={colour ?? "auto"}
              accessibilityRole="radio"
              accessibilityLabel={colour ? t("colourOption", { n: index }) : t("colourAuto")}
              accessibilityState={{ checked: on }}
              onPress={() => onChange(colour)}
              className={`size-11 items-center justify-center rounded-full border-2 ${on ? "border-foreground" : "border-transparent"}`}
            >
              {colour ? (
                <View className="size-8 items-center justify-center rounded-full" style={{ backgroundColor: colour }}>
                  {on ? <Check size={16} color="#ffffff" /> : null}
                </View>
              ) : (
                <View className="size-8 items-center justify-center rounded-full border border-dashed border-input bg-muted">
                  <Text className="text-caption text-muted-foreground">A</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
