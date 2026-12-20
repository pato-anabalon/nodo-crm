import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react-native";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text } from "@/components/text";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";
import { useColor } from "@/lib/brand";
import { cardShadow } from "@/lib/surface";
import { Button } from "./button";
import { NodoLockup } from "./nodo-mark";

/** The page every screen sits on: the panel, the safe area, the phone's gutter. */
export function Screen({ children, edges = ["top", "bottom"] }: { children: ReactNode; edges?: Edge[] }) {
  return (
    <SafeAreaView edges={edges} className="flex-1 bg-panel">
      {children}
    </SafeAreaView>
  );
}

/**
 * The head of the screens before a company is open — signing in, the code,
 * choosing — as the web's sign-in draws it: a mark above a centred title.
 * There is no company yet, so the mark is Nodo CRM's own, with its name.
 */
export function AuthHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View className="items-center gap-section">
      <NodoLockup size={44} />
      <View className="items-center gap-1">
        <Text accessibilityRole="header" className="text-center text-title-2 text-foreground">
          {title}
        </Text>
        {subtitle ? <Text className="text-center text-callout text-muted-foreground">{subtitle}</Text> : null}
      </View>
    </View>
  );
}

/** The form of those screens, on a card lifted off the panel. */
export function AuthCard({ children }: { children: ReactNode }) {
  return (
    <View className="gap-stack-loose rounded-xl border border-muted bg-card p-card-pad" style={cardShadow}>
      {children}
    </View>
  );
}

export function Loading() {
  const color = useColor("muted-foreground");
  return (
    <View className="flex-1 items-center justify-center">
      <ActivityIndicator color={color} />
    </View>
  );
}

/** Empty is a state, not a fault: said plainly, centred, quiet. */
export function Empty({ text }: { text: string }) {
  return (
    <View className="flex-1 items-center justify-center px-gutter py-section">
      <Text className="text-center text-callout text-muted-foreground">{text}</Text>
    </View>
  );
}

/** What went wrong, and the way to try again — never a dead end. */
export function Failed({ text, retry, retryLabel }: { text: string; retry: () => void; retryLabel: string }) {
  return (
    <View className="flex-1 items-center justify-center gap-stack-loose px-gutter py-section">
      <Text className="text-center text-callout text-muted-foreground">{text}</Text>
      <Button label={retryLabel} variant="secondary" onPress={retry} />
    </View>
  );
}

export function ErrorText({ children }: { children?: string | null }) {
  if (!children) return null;
  return (
    <Text accessibilityLiveRegion="polite" className="text-callout text-destructive">
      {children}
    </Text>
  );
}

/** An icon in the native header — the company's colour, a thumb's worth of target, named for a screen reader. */
export function HeaderButton({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  const tint = useColor("brand-ink");
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} className="size-11 items-center justify-center">
      <Icon size={22} color={tint} />
    </Pressable>
  );
}

/** Several header icons side by side. */
export function HeaderButtons({ children }: { children: ReactNode }) {
  return <View className="flex-row items-center">{children}</View>;
}
