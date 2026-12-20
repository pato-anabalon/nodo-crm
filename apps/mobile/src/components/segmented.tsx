import { Pressable, View } from "react-native";
import { Text } from "@/components/text";
import { haptic } from "@/lib/haptics";
import { cardShadow } from "@/lib/surface";

/**
 * The kit's segmented control, as on the web: the options on the muted fill,
 * the chosen one lifted onto a card. `role` says what it is to a screen
 * reader — tabs over a list, or a choice that is saved.
 */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  role = "tab",
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  role?: "tab" | "radio";
}) {
  return (
    <View accessibilityRole={role === "tab" ? "tablist" : "radiogroup"} className="flex-row gap-1 rounded-xl bg-muted p-1">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole={role}
            accessibilityState={role === "tab" ? { selected } : { checked: selected }}
            onPress={() => {
              if (option.value !== value) haptic("select");
              onChange(option.value);
            }}
            className={`min-h-10 flex-1 items-center justify-center rounded-lg ${selected ? "bg-card" : "active:opacity-70"}`}
            style={selected ? cardShadow : undefined}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              className={`px-1 text-callout ${selected ? "font-semibold text-foreground" : "text-muted-foreground"}`}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
