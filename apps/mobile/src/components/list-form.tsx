import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/text";
import { useTranslations } from "use-intl";
import { useErrorText, useFieldError } from "@/lib/errors";
import { useSaveList, type ListInput } from "@/lib/queries";
import { Button } from "./button";
import { Field } from "./field";
import { FormScroll } from "./form-scroll";
import { ErrorText } from "./screen";

type Values = { name: string; description: string };

/**
 * Making a list or changing one: a name and what it's for. Editing sends only
 * what changed, so renaming from the phone leaves a description formatted on
 * the web as it was — and touching one is warned about first.
 */
export function ListForm({
  jobId,
  listId,
  initial,
  descriptionFormatted = false,
  submitLabel,
}: {
  jobId: string;
  listId?: string;
  initial: Values;
  descriptionFormatted?: boolean;
  submitLabel: string;
}) {
  const t = useTranslations();
  const errorText = useErrorText();
  const fieldError = useFieldError();
  const save = useSaveList(jobId);
  const [values, setValues] = useState(initial);

  const submit = () => {
    const changed = (Object.keys(values) as (keyof Values)[]).filter((key) => !listId || values[key] !== initial[key]);
    if (changed.length === 0) return router.back();
    const body: ListInput = Object.fromEntries(changed.map((key) => [key, values[key]]));
    save.mutate({ listId, values: body }, { onSuccess: () => router.back() });
  };

  const nameError = fieldError(save.error, "name");

  return (
    <FormScroll contentContainerClassName="gap-section px-gutter pb-section pt-stack-loose">
      <View className="gap-stack-loose">
        <Field
          label={t("jobs.todos.listName")}
          value={values.name}
          onChangeText={(name) => setValues((current) => ({ ...current, name }))}
          placeholder={t("jobs.todos.listNamePlaceholder")}
          error={nameError}
          autoFocus={!listId}
          returnKeyType="next"
        />
        <View className="gap-1.5">
          <Field
            label={t("jobs.todos.listDescription")}
            value={values.description}
            onChangeText={(description) => setValues((current) => ({ ...current, description }))}
            placeholder={t("jobs.todos.listDescriptionPlaceholder")}
            error={fieldError(save.error, "description")}
            multiline
            textAlignVertical="top"
            className="min-h-28 rounded-lg border border-input bg-field px-4 py-3 text-body text-foreground"
          />
          {descriptionFormatted ? (
            <Text className="text-footnote text-muted-foreground">{t("mobile.todos.descriptionFormatted")}</Text>
          ) : null}
        </View>
      </View>
      <View className="gap-stack">
        {save.error && !nameError ? <ErrorText>{errorText(save.error)}</ErrorText> : null}
        <Button label={submitLabel} busy={save.isPending} disabled={!values.name.trim()} onPress={submit} />
      </View>
    </FormScroll>
  );
}
