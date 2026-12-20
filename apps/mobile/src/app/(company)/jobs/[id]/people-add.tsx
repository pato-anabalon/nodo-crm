import { router, useLocalSearchParams } from "expo-router";
import { Check } from "lucide-react-native";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslations } from "use-intl";
import { Avatar, personName } from "@/components/avatars";
import { Button } from "@/components/button";
import { Empty, ErrorText, Failed } from "@/components/screen";
import { Text } from "@/components/text";
import { ListSkeleton } from "@/components/skeleton";
import { useColor } from "@/lib/brand";
import { useErrorText } from "@/lib/errors";
import { useJobWrites, useMemberCandidates } from "@/lib/queries";
import { cardShadow } from "@/lib/surface";

/** Everybody in the company not on the job yet, with their trades; the ones ticked are added together, and told. */
export default function AddPeople() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations();
  const errorText = useErrorText();
  const candidates = useMemberCandidates(id);
  const { addPeople } = useJobWrites(id);
  const [picked, setPicked] = useState<string[]>([]);
  const tick = useColor("primary");
  const insets = useSafeAreaInsets();

  if (candidates.isPending) return <ListSkeleton rows={6} leading="avatar" />;
  if (!candidates.data)
    return <Failed text={errorText(candidates.error)} retry={() => candidates.refetch()} retryLabel={t("mobile.retry")} />;
  if (candidates.data.people.length === 0) return <Empty text={t("jobs.people.nobodyLeft")} />;

  return (
    <View className="flex-1">
      <ScrollView contentContainerClassName="px-gutter pb-section pt-stack">
        <View className="overflow-hidden rounded-xl border border-muted bg-card" style={cardShadow}>
          {candidates.data.people.map((person, index) => {
            const on = picked.includes(person.id);
            return (
              <Pressable
                key={person.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => setPicked((current) => (on ? current.filter((other) => other !== person.id) : [...current, person.id]))}
                className={`min-h-14 flex-row items-center gap-3 px-card-pad py-2 active:bg-muted ${index ? "border-t border-border" : ""}`}
              >
                <Avatar person={person} size={32} />
                <View className="flex-1">
                  <Text className="text-body text-card-foreground">{personName(person)}</Text>
                  {person.trades.length ? <Text className="text-footnote text-muted-foreground">{person.trades.join(" · ")}</Text> : null}
                </View>
                {on ? <Check size={20} color={tick} /> : null}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <View className="gap-stack border-t border-muted bg-card px-gutter pt-3" style={{ paddingBottom: Math.max(insets.bottom, 12) + 8 }}>
        <ErrorText>{addPeople.error ? errorText(addPeople.error) : null}</ErrorText>
        <Button
          label={t("jobs.people.addSelected")}
          busy={addPeople.isPending}
          disabled={picked.length === 0}
          onPress={() => addPeople.mutate(picked, { onSuccess: () => router.back() })}
        />
      </View>
    </View>
  );
}
