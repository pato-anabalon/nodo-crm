import Constants from "expo-constants";
import { Link } from "expo-router";
import { Bell, ChevronRight } from "lucide-react-native";
import { Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/text";
import { useTranslations } from "use-intl";
import { Button } from "@/components/button";
import { CompanyMark } from "@/components/company-mark";
import { Screen } from "@/components/screen";
import { Segmented } from "@/components/segmented";
import { useAppearance } from "@/lib/appearance";
import { useMe } from "@/lib/queries";
import { useSession } from "@/lib/session";
import { useColor } from "@/lib/brand";
import { brandWash, cardShadow } from "@/lib/surface";

/** Who is signed in, where, and the two ways out: another company, or signing out of this phone. */
export default function Profile() {
  const t = useTranslations("mobile");
  const { data: me } = useMe();
  const { state, leaveCompany, signOut } = useSession();
  const several = state.status === "signedIn" && (state.companies?.length ?? 2) > 1;

  return (
    <Screen edges={["top"]}>
      <ScrollView contentContainerClassName="gap-section px-gutter pb-section pt-stack-loose">
        <Text accessibilityRole="header" className="text-title-1 text-foreground">
          {t("tabs.profile")}
        </Text>

        {me ? (
          <View className="gap-stack-loose rounded-xl border border-muted bg-card p-card-pad" style={cardShadow}>
            <View className="gap-0.5">
              <Text className="text-headline text-card-foreground">{me.user.name ?? me.user.email}</Text>
              {me.user.name ? <Text className="text-callout text-muted-foreground">{me.user.email}</Text> : null}
            </View>
            <View className="h-px bg-border" />
            <View className="flex-row items-center gap-3">
              <CompanyMark company={me.company} />
              <View className="flex-1 gap-0.5">
                <Text className="text-label text-muted-foreground">{t("profile.company")}</Text>
                <Text className="text-callout text-card-foreground">{me.company.name}</Text>
              </View>
            </View>
          </View>
        ) : null}

        <NotificationsRow />

        <AppearancePicker />

        <View className="gap-stack">
          {several ? <Button label={t("profile.switchCompany")} variant="secondary" onPress={leaveCompany} /> : null}
          <Button label={t("profile.signOut")} variant="ghost" onPress={signOut} />
        </View>

        <Text className="text-center text-caption text-muted-foreground">
          {t("profile.version", { version: Constants.expoConfig?.version ?? "" })}
        </Text>
      </ScrollView>
    </Screen>
  );
}

/** The way to which notices reach this phone — and the email and the bell, which the same switches govern. */
function NotificationsRow() {
  const t = useTranslations("mobile.notificationPrefs");
  const icon = useColor("brand-ink");
  const chevron = useColor("muted-foreground");
  const chip = brandWash(useColor("primary"))?.backgroundColor;

  return (
    <Link href="/notification-settings" asChild>
      <Pressable
        accessibilityRole="button"
        className="min-h-16 flex-row items-center gap-3 rounded-xl border border-muted bg-card px-card-pad py-3 active:bg-muted"
        style={cardShadow}
      >
        <View className="size-10 items-center justify-center rounded-lg bg-muted" style={chip ? { backgroundColor: chip } : undefined}>
          <Bell size={20} color={icon} />
        </View>
        <View className="flex-1 gap-0.5">
          <Text className="text-headline text-card-foreground">{t("row")}</Text>
          <Text className="text-footnote text-muted-foreground">{t("rowHint")}</Text>
        </View>
        <ChevronRight size={20} color={chevron} />
      </Pressable>
    </Link>
  );
}

/** Three segments: the phone's own setting, or always light, or always dark. */
function AppearancePicker() {
  const t = useTranslations("mobile.profile.appearance");
  const { choice, choose, choices } = useAppearance();

  return (
    <View className="gap-stack">
      <Text className="text-label text-muted-foreground">{t("title")}</Text>
      <Segmented
        role="radio"
        value={choice}
        onChange={choose}
        options={choices.map((option) => ({ value: option, label: t(option) }))}
      />
    </View>
  );
}
