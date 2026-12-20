import { router, Stack, useLocalSearchParams } from "expo-router";
import { UserMinus, UserPlus } from "lucide-react-native";
import { Pressable, RefreshControl, ScrollView, Switch, View } from "react-native";
import { useTranslations } from "use-intl";
import { Avatar, personName } from "@/components/avatars";
import { useDialog } from "@/components/dialog";
import { ErrorText, Failed, HeaderButton } from "@/components/screen";
import { Text } from "@/components/text";
import { ListSkeleton } from "@/components/skeleton";
import { useColor } from "@/lib/brand";
import { useErrorText } from "@/lib/errors";
import { canOn, useJob, useJobWrites, useMe } from "@/lib/queries";
import { usePullRefresh } from "@/lib/pull-refresh";
import { cardShadow } from "@/lib/surface";

/**
 * Who is on the job, as the web's People card: the person reading can choose
 * whether they hear about it, and with `jobs.members` people are added and
 * taken off — taking somebody off asks first, and what they wrote stays.
 */
export default function PeopleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations();
  const errorText = useErrorText();
  const job = useJob(id);
  const pull = usePullRefresh(() => job.refetch());
  const { data: me } = useMe();
  const { removePerson, follow } = useJobWrites(id);
  const { confirm } = useDialog();
  const spinner = useColor("muted-foreground");
  const danger = useColor("danger");
  const on = useColor("primary");
  const off = useColor("muted");

  if (job.isPending) return <ListSkeleton rows={4} leading="avatar" />;
  if (!job.data) return <Failed text={errorText(job.error)} retry={() => job.refetch()} retryLabel={t("mobile.retry")} />;

  const { members, name: jobName } = job.data.job;
  const canManage = canOn(job.data, "jobs.members");

  const remove = async (person: (typeof members)[number]) => {
    const yes = await confirm({
      title: t("jobs.people.removeTitle", { name: personName(person) }),
      body: t("jobs.people.removeBody"),
      confirmLabel: t("jobs.people.remove"),
      cancelLabel: t("mobile.attach.cancel"),
      destructive: true,
    });
    if (yes) removePerson.mutate(person.id);
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: canManage
            ? () => (
                <HeaderButton
                  icon={UserPlus}
                  label={t("jobs.people.add")}
                  onPress={() => router.push({ pathname: "/jobs/[id]/people-add", params: { id } })}
                />
              )
            : undefined,
        }}
      />
      <ScrollView
        contentContainerClassName="gap-stack-loose px-gutter pb-section pt-stack"
        refreshControl={<RefreshControl {...pull} tintColor={spinner} />}
      >
        <Text className="text-callout text-muted-foreground">{jobName}</Text>
        <ErrorText>{removePerson.error ? errorText(removePerson.error) : follow.error ? errorText(follow.error) : null}</ErrorText>
        <View className="overflow-hidden rounded-xl border border-muted bg-card" style={cardShadow}>
          {members.map((person, index) => {
            const mine = person.id === me?.user.id;
            return (
              <View key={person.id} className={`gap-2 px-card-pad py-3 ${index ? "border-t border-border" : ""}`}>
                <View className="flex-row items-center gap-3">
                  <Avatar person={person} size={36} />
                  <View className="flex-1">
                    <Text className="text-body text-card-foreground">
                      {personName(person)}
                      {mine ? <Text className="text-muted-foreground"> ({t("jobs.people.you")})</Text> : null}
                    </Text>
                    {person.name ? <Text className="text-footnote text-muted-foreground">{person.email}</Text> : null}
                  </View>
                  {canManage && !mine ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${t("jobs.people.remove")} ${personName(person)}`}
                      onPress={() => void remove(person)}
                      hitSlop={8}
                      className="size-11 items-center justify-center"
                    >
                      <UserMinus size={20} color={danger} />
                    </Pressable>
                  ) : null}
                </View>
                {mine ? (
                  <View className="min-h-11 flex-row items-center gap-3 pl-12">
                    <Text className="flex-1 text-callout text-card-foreground">{t("jobs.people.follow")}</Text>
                    <Switch
                      accessibilityLabel={t("jobs.people.follow")}
                      value={follow.isPending ? (follow.variables ?? person.following) : person.following}
                      onValueChange={(following) => follow.mutate(following)}
                      trackColor={{ true: on, false: off }}
                      thumbColor="#ffffff"
                      ios_backgroundColor={off}
                    />
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </>
  );
}
