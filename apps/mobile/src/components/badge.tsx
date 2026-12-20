import { View } from "react-native";
import { Text } from "@/components/text";

export type BadgeTone = "success" | "warning" | "info" | "danger" | "neutral";

// The web's soft badges (`components/ui/badge.tsx`), on the same tokens: a
// tone on its own palest fill. Neutral's text isn't muted-foreground, which
// reads at 4.39 on the muted fill.
const TONES: Record<BadgeTone, { fill: string; text: string }> = {
  success: { fill: "bg-success-soft", text: "text-success" },
  warning: { fill: "bg-warning-soft", text: "text-warning" },
  info: { fill: "bg-info-soft", text: "text-info" },
  danger: { fill: "bg-danger-soft", text: "text-danger" },
  neutral: { fill: "bg-muted", text: "text-secondary-foreground" },
};

/** A state read in passing down a list, where a solid fill would shout. */
export function Badge({ tone, children }: { tone: BadgeTone; children: React.ReactNode }) {
  const { fill, text } = TONES[tone];
  return (
    <View className={`self-start rounded-sm px-2 py-0.5 ${fill}`}>
      <Text className={`text-caption font-medium ${text}`} numberOfLines={1}>
        {children}
      </Text>
    </View>
  );
}
