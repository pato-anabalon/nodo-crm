import { Send, type LucideIcon } from "lucide-react-native";
import { ActivityIndicator, Pressable } from "react-native";
import { useColor } from "@/lib/brand";

/**
 * The square beside a message box, the same 48 as the paperclip and the box
 * itself, so the row lines up whatever the language: a worded button grew
 * with its label and pushed the box into two lines. Named for a screen
 * reader, since there's no word on it.
 */
export function SendButton({
  label,
  ready,
  busy,
  onPress,
  icon: Icon = Send,
}: {
  label: string;
  ready: boolean;
  busy: boolean;
  onPress: () => void;
  icon?: LucideIcon;
}) {
  const ink = useColor("primary-foreground");
  const off = !ready || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      className={`size-12 items-center justify-center rounded-lg bg-primary active:opacity-80 ${ready ? "" : "opacity-40"}`}
    >
      {busy ? <ActivityIndicator color={ink} /> : <Icon size={22} color={ink} />}
    </Pressable>
  );
}
