import { calendarWeeks } from "@nodo/core/jobs/schedule/calendar";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import type { SharedValue } from "react-native-reanimated";
import { Text } from "@/components/text";
import { useColor } from "@/lib/brand";
import { haptic } from "@/lib/haptics";
import { toDayKey } from "@/lib/days";
import { formatClock } from "@/lib/format";
import { Button } from "./button";
import { Sheet } from "./sheet";

/**
 * The app's own date and time pickers, on the same sheet as every other
 * dialog — the system's are Material's and Apple's, in their colours and
 * face, and on Android follow the native theme rather than the app's. Days
 * are `YYYY-MM-DD` and times `HH:MM` throughout, as the server reads them.
 */

export type DayPick = {
  title: string;
  value: string | null;
  /** The first day that may be picked — an end, after its start. The ones before it are shown, and can't be pressed. */
  min?: string | null;
  formatLocale: string;
  cancelLabel: string;
  previousLabel: string;
  nextLabel: string;
};
export type TimePick = {
  title: string;
  value: string | null;
  /** The earliest time that may be picked — an end, on the day it starts. Earlier ones show, and can't be pressed. */
  min?: string | null;
  formatLocale: string;
  confirmLabel: string;
  cancelLabel: string;
};

const firstOfMonth = (day: string) => `${day.slice(0, 7)}-01`;

function shiftMonth(month: string, by: number): string {
  const date = new Date(`${month}T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + by);
  return date.toISOString().slice(0, 10);
}

const utc = (day: string) => new Date(`${day}T00:00:00Z`);

/** A month at a time, weeks from Monday as the web's calendar draws them; a tap is the answer. */
export function DaySheet({
  dialog,
  progress,
  onAnswer,
}: {
  dialog: DayPick;
  progress: SharedValue<number>;
  onAnswer: (day: string | null) => void;
}) {
  const today = toDayKey(new Date());
  // Opens on the chosen day's month, or the first one allowed, or this one.
  const [month, setMonth] = useState(firstOfMonth(dialog.value ?? (dialog.min && dialog.min > today ? dialog.min : today)));
  const tint = useColor("brand-ink");
  const weeks = calendarWeeks(month, 6);
  const heading = new Intl.DateTimeFormat(dialog.formatLocale, { month: "long", year: "numeric", timeZone: "UTC" }).format(utc(month));
  const weekday = new Intl.DateTimeFormat(dialog.formatLocale, { weekday: "narrow", timeZone: "UTC" });
  const spoken = new Intl.DateTimeFormat(dialog.formatLocale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

  return (
    <Sheet title={dialog.title} progress={progress} onDismiss={() => onAnswer(null)}>
      <View className="flex-row items-center">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={dialog.previousLabel}
          onPress={() => setMonth(shiftMonth(month, -1))}
          className="size-11 items-center justify-center rounded-lg active:bg-muted"
        >
          <ChevronLeft size={22} color={tint} />
        </Pressable>
        <Text accessibilityRole="header" className="flex-1 text-center text-headline capitalize text-popover-foreground">
          {heading}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={dialog.nextLabel}
          onPress={() => setMonth(shiftMonth(month, 1))}
          className="size-11 items-center justify-center rounded-lg active:bg-muted"
        >
          <ChevronRight size={22} color={tint} />
        </Pressable>
      </View>
      <View>
        <View className="flex-row">
          {weeks[0].map((day) => (
            <Text key={day} className="flex-1 text-center text-caption uppercase text-muted-foreground">
              {weekday.format(utc(day))}
            </Text>
          ))}
        </View>
        {weeks.map((week) => (
          <View key={week[0]} className="flex-row">
            {week.map((day) => {
              const inMonth = day.slice(0, 7) === month.slice(0, 7);
              const chosen = day === dialog.value;
              const isToday = day === today;
              const off = !!dialog.min && day < dialog.min;
              return (
                <Pressable
                  key={day}
                  accessibilityRole="button"
                  accessibilityLabel={spoken.format(utc(day))}
                  accessibilityState={{ selected: chosen, disabled: off }}
                  disabled={off}
                  onPress={() => {
                    haptic("select");
                    onAnswer(day);
                  }}
                  className={`h-12 flex-1 items-center justify-center ${off ? "opacity-30" : ""}`}
                >
                  <View
                    className={`size-10 items-center justify-center rounded-full ${
                      chosen ? "bg-primary" : isToday ? "border border-primary" : ""
                    }`}
                  >
                    <Text
                      className={`text-callout tabular-nums ${
                        chosen ? "font-semibold text-primary-foreground" : inMonth ? "text-popover-foreground" : "text-muted-foreground"
                      }`}
                    >
                      {Number(day.slice(8))}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <Button label={dialog.cancelLabel} variant="secondary" onPress={() => onAnswer(null)} />
    </Sheet>
  );
}

const ROW = 48;
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Hours and minutes in two columns, the hour in the company's way of writing
 * it (7 am, 07). Five-minute steps — nobody books a scaffold for 07:23 — but a
 * time already off the step stays offered, so editing one doesn't move it.
 */
export function TimeSheet({
  dialog,
  progress,
  onAnswer,
}: {
  dialog: TimePick;
  progress: SharedValue<number>;
  onAnswer: (time: string | null) => void;
}) {
  const [initialHour, initialMinute] = (dialog.value ?? "08:00").split(":").map(Number);
  const [hour, setHour] = useState(initialHour);
  const [minute, setMinute] = useState(initialMinute);
  const [minHour, minMinute] = dialog.min ? dialog.min.split(":").map(Number) : [0, 0];
  // The minimum is offered even off the five-minute step, so an end can equal its start.
  const minutes = [
    ...new Set([...Array.from({ length: 12 }, (_, step) => step * 5), initialMinute, ...(dialog.min ? [minMinute] : [])]),
  ].sort((a, b) => a - b);
  const pickHour = (next: number) => {
    setHour(next);
    // Onto the earliest hour, a minute before the minimum comes up to it.
    if (next === minHour && minute < minMinute) setMinute(minMinute);
  };
  const hourLabel = new Intl.DateTimeFormat(dialog.formatLocale, { hour: "numeric", timeZone: "UTC" });
  const value = `${pad(hour)}:${pad(minute)}`;

  return (
    <Sheet title={dialog.title} progress={progress} onDismiss={() => onAnswer(null)} dragFromTop>
      <Text className="text-center text-title-1 tabular-nums text-popover-foreground">{formatClock(value, dialog.formatLocale)}</Text>
      <View className="flex-row gap-2" style={{ height: ROW * 5 }}>
        <Column
          items={HOURS}
          selected={hour}
          off={(h) => h < minHour}
          label={(h) => hourLabel.format(new Date(Date.UTC(1970, 0, 1, h)))}
          onPick={pickHour}
        />
        <Column items={minutes} selected={minute} off={(m) => hour === minHour && m < minMinute} label={pad} onPick={setMinute} />
      </View>
      <View className="gap-2">
        <Button label={dialog.confirmLabel} onPress={() => onAnswer(value)} />
        <Button label={dialog.cancelLabel} variant="secondary" onPress={() => onAnswer(null)} />
      </View>
    </Sheet>
  );
}

function Column({
  items,
  selected,
  off,
  label,
  onPick,
}: {
  items: number[];
  selected: number;
  /** Before the minimum: shown, not pressable. */
  off: (n: number) => boolean;
  label: (n: number) => string;
  onPick: (n: number) => void;
}) {
  // Opened with the chosen one in the middle of the five rows on show.
  const offset = Math.max(0, (items.indexOf(selected) - 2) * ROW);
  return (
    <ScrollView className="flex-1 rounded-lg bg-muted" contentOffset={{ x: 0, y: offset }} showsVerticalScrollIndicator={false}>
      {items.map((item) => {
        const chosen = item === selected;
        const disabled = off(item);
        return (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityState={{ selected: chosen, disabled }}
            disabled={disabled}
            onPress={() => {
              if (item !== selected) haptic("select");
              onPick(item);
            }}
            style={{ height: ROW }}
            className={`items-center justify-center rounded-lg ${chosen ? "bg-primary" : "active:bg-card"} ${disabled ? "opacity-30" : ""}`}
          >
            <Text className={`text-body tabular-nums ${chosen ? "font-semibold text-primary-foreground" : "text-foreground"}`}>
              {label(item)}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
