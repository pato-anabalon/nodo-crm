import { CalendarDays, Clock, X } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { Text } from "@/components/text";
import { useTranslations } from "use-intl";
import { useColor } from "@/lib/brand";
import { formatClock, formatDay } from "@/lib/format";
import { useDialog } from "./dialog";

/**
 * A day or a time, picked on the app's own sheet (`pickDay`, `pickTime`) —
 * the same on both phones, in the app's light or dark, where the system's
 * pickers were Material's and Apple's. The value is what the server reads:
 * `YYYY-MM-DD`, `HH:MM`, or null; `clearable` offers the cross that empties it.
 */
export function DateField({
  label,
  value,
  onChange,
  formatLocale,
  clearable = true,
  min,
  error,
}: {
  label: string;
  value: string | null;
  onChange: (day: string | null) => void;
  formatLocale: string;
  clearable?: boolean;
  /** The first day that may be picked. */
  min?: string | null;
  error?: string;
}) {
  const t = useTranslations("mobile");
  const { pickDay } = useDialog();

  const pick = async () => {
    const day = await pickDay({
      title: label,
      value,
      min,
      formatLocale,
      cancelLabel: t("attach.cancel"),
      previousLabel: t("pickers.previousMonth"),
      nextLabel: t("pickers.nextMonth"),
    });
    if (day) onChange(day);
  };

  return (
    <PickerField
      label={label}
      icon={CalendarDays}
      shown={value ? formatDay(value, formatLocale) : null}
      placeholder={t("job.pickDate")}
      onPress={() => void pick()}
      onClear={clearable && value ? () => onChange(null) : undefined}
      clearLabel={t("job.clearDate")}
      error={error}
    />
  );
}

export function TimeField({
  label,
  value,
  onChange,
  formatLocale,
  min,
  error,
}: {
  label: string;
  value: string | null;
  onChange: (time: string) => void;
  formatLocale: string;
  /** The earliest time that may be picked. */
  min?: string | null;
  error?: string;
}) {
  const t = useTranslations("mobile");
  const { pickTime } = useDialog();

  const pick = async () => {
    const time = await pickTime({
      title: label,
      value,
      min,
      formatLocale,
      confirmLabel: t("pickers.setTime"),
      cancelLabel: t("attach.cancel"),
    });
    if (time) onChange(time);
  };

  return (
    <PickerField
      label={label}
      icon={Clock}
      shown={value ? formatClock(value, formatLocale) : null}
      placeholder={t("pickers.pickTime")}
      onPress={() => void pick()}
      error={error}
    />
  );
}

function PickerField({
  label,
  icon: Icon,
  shown,
  placeholder,
  onPress,
  onClear,
  clearLabel,
  error,
}: {
  label: string;
  icon: typeof Clock;
  shown: string | null;
  placeholder: string;
  onPress: () => void;
  onClear?: () => void;
  clearLabel?: string;
  error?: string;
}) {
  const muted = useColor("muted-foreground");
  return (
    <View className="gap-1.5">
      <Text className="text-footnote font-medium text-foreground">{label}</Text>
      <View className="flex-row items-center gap-1">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={shown ? `${label}: ${shown}` : label}
          onPress={onPress}
          className={`min-h-12 flex-1 flex-row items-center gap-2 rounded-lg border bg-field px-4 ${error ? "border-destructive" : "border-input"}`}
        >
          <Icon size={18} color={muted} />
          <Text className={`text-body ${shown ? "text-foreground" : "text-muted-foreground"}`}>{shown ?? placeholder}</Text>
        </Pressable>
        {onClear ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={clearLabel}
            hitSlop={8}
            onPress={onClear}
            className="size-11 items-center justify-center"
          >
            <X size={20} color={muted} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text className="text-footnote text-destructive">{error}</Text> : null}
    </View>
  );
}
