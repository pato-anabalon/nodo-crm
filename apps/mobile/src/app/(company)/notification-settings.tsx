import { RefreshControl, ScrollView, Switch, View } from "react-native";
import { useTranslations } from "use-intl";
import { ErrorText, Failed } from "@/components/screen";
import { ListSkeleton } from "@/components/skeleton";
import { Text } from "@/components/text";
import { useColor } from "@/lib/brand";
import { useErrorText } from "@/lib/errors";
import { haptic } from "@/lib/haptics";
import { usePullRefresh } from "@/lib/pull-refresh";
import { useMe, useNotificationPrefs, useSetNotificationPref } from "@/lib/queries";
import { cardShadow } from "@/lib/surface";

/**
 * Which notices reach this person from this company — the web's "My
 * notifications", grouped by where they come from and cut to the groups the
 * profile reaches: somebody on site sees jobs and the clock, not leads. One
 * switch per kind covers all three doorways, the email, the bell and the
 * push. It flips at once and goes back if the server refuses it.
 */
export default function NotificationSettings() {
  const t = useTranslations();
  const errorText = useErrorText();
  const { data: me } = useMe();
  const prefs = useNotificationPrefs();
  const set = useSetNotificationPref();
  const pull = usePullRefresh(() => prefs.refetch());
  const spinner = useColor("muted-foreground");
  const on = useColor("primary");
  const off = useColor("muted");

  if (prefs.isPending) return <ListSkeleton rows={5} />;
  if (!prefs.data) return <Failed text={errorText(prefs.error)} retry={() => prefs.refetch()} retryLabel={t("mobile.retry")} />;

  return (
    <ScrollView
      contentContainerClassName="gap-section px-gutter pb-section pt-stack"
      refreshControl={<RefreshControl {...pull} tintColor={spinner} />}
    >
      <Text className="text-callout text-muted-foreground">{t("mobile.notificationPrefs.subtitle", { company: me?.company.name ?? "" })}</Text>
      <ErrorText>{set.error ? errorText(set.error) : null}</ErrorText>
      {prefs.data.groups.map(({ group, kinds }) => (
        <View key={group} className="gap-stack">
          <Text accessibilityRole="header" className="text-label text-muted-foreground">
            {t(`mobile.notificationPrefs.groups.${group}`)}
          </Text>
          <View className="overflow-hidden rounded-xl border border-muted bg-card" style={cardShadow}>
            {kinds.map(({ kind, enabled }, index) => {
              const label = t(`notificationSettings.kinds.${kind}` as "notificationSettings.kinds.JOB_POST");
              return (
                <View key={kind} className={`min-h-16 flex-row items-center gap-3 py-3 pl-card-pad pr-3 ${index ? "border-t border-border" : ""}`}>
                  <View className="flex-1 gap-0.5">
                    <Text className="text-body text-card-foreground">{label}</Text>
                    <Text className="text-footnote text-muted-foreground">
                      {t(`notificationSettings.kinds.${kind}_hint` as "notificationSettings.kinds.JOB_POST_hint")}
                    </Text>
                  </View>
                  <Switch
                    accessibilityLabel={label}
                    value={enabled}
                    onValueChange={(next) => {
                      haptic("select");
                      set.mutate({ kind, enabled: next });
                    }}
                    trackColor={{ true: on, false: off }}
                    thumbColor="#ffffff"
                    ios_backgroundColor={off}
                  />
                </View>
              );
            })}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
