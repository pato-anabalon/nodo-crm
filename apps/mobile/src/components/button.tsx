import { ActivityIndicator, Pressable, type PressableProps } from "react-native";
import { Text } from "@/components/text";
import { PRESS_SCALE } from "@nodo/tokens/motion";
import { TINTED_SHADOW, boxShadow } from "@nodo/tokens/shadow";
import { useColor } from "@/lib/brand";

/**
 * 48 tall — the app's ordinary target, for gloves and dirty hands — and it
 * answers the moment it's pressed, not when it's let go. Busy keeps its
 * width and reads as such to a screen reader. Shaped as the kit's: a 10
 * radius, and a filled one glows in its own colour — the company's.
 */
type Props = Omit<PressableProps, "children"> & {
  label: string;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  busy?: boolean;
};

const SURFACE = {
  primary: "bg-primary",
  secondary: "bg-secondary",
  ghost: "bg-transparent",
  danger: "bg-destructive-fill",
} as const;

const INK = {
  primary: "text-primary-foreground",
  secondary: "text-secondary-foreground",
  ghost: "text-brand-ink",
  danger: "text-destructive-fill-foreground",
} as const;

export function Button({ label, variant = "primary", busy = false, disabled, ...props }: Props) {
  const spinner = useColor(variant === "primary" ? "primary-foreground" : variant === "danger" ? "destructive-fill-foreground" : "foreground");
  const off = disabled || busy;
  const primary = useColor("primary");
  // Only from a plain hex: anything else would reach React Native as CSS it can't read.
  const glow = variant === "primary" && !off && /^#[0-9a-f]{6}$/i.test(primary) ? { boxShadow: boxShadow(TINTED_SHADOW, primary) } : undefined;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy }}
      disabled={off}
      className={`min-h-12 flex-row items-center justify-center rounded-lg px-5 ${SURFACE[variant]} ${off ? "opacity-60" : ""}`}
      style={({ pressed }) => [glow, pressed ? { transform: [{ scale: PRESS_SCALE }] } : undefined]}
      {...props}
    >
      {busy ? <ActivityIndicator color={spinner} /> : <Text className={`text-body font-semibold ${INK[variant]}`}>{label}</Text>}
    </Pressable>
  );
}
