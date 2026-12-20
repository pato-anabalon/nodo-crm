import type { LucideIcon } from "lucide-react-native";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BackHandler, KeyboardAvoidingView, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { DURATIONS, EASINGS } from "@nodo/tokens/motion";
import { Text, TextInput } from "@/components/text";
import { Button } from "@/components/button";
import { useColor } from "@/lib/brand";
import { haptic } from "@/lib/haptics";
import { brandWash, raisedShadow } from "@/lib/surface";
import { DaySheet, TimeSheet, type DayPick, type TimePick } from "./pickers";
import { Sheet } from "./sheet";

/**
 * The app's own dialogs, in place of `Alert.alert` and the iOS action sheet.
 * Those are the system's: their face, colours and capitals can't be touched,
 * and on Android they follow the native theme rather than the app's choice
 * of light or dark. These are drawn with the kit, the same on both phones.
 *
 * Asked for imperatively, as `Alert` was — `await confirm(…)` — so a call site
 * stays one expression. The answer arrives once the dialog has gone, so a
 * camera or a picker opened from it never meets it half closed.
 *
 * Drawn over the app in its own tree, not in React Native's `Modal`: on
 * Android a `Modal` is a window of its own, laid out first without the
 * navigation bar and then with it, so a sheet anchored to its bottom
 * slid in and then jumped down by the bar's height.
 */
type Confirm = {
  title: string;
  body?: string;
  confirmLabel: string;
  cancelLabel: string;
  /** Ending or deleting something: the button is drawn in the danger colour. */
  destructive?: boolean;
};

type Choice<T extends string> = {
  title: string;
  /** A destructive one is drawn in the danger colour; what it does is still asked with `confirm`. */
  options: {
    value: T;
    label: string;
    icon: LucideIcon;
    destructive?: boolean;
    /** A colour on offer, shown as itself in place of the icon. */
    swatch?: string;
  }[];
  cancelLabel: string;
};

/** A name asked for — a new folder, a file renamed. The answer is trimmed; an empty one can't be sent. */
type Ask = {
  title: string;
  label: string;
  initial?: string;
  placeholder?: string;
  confirmLabel: string;
  cancelLabel: string;
};

type Shown =
  | ({ kind: "confirm" } & Confirm)
  | ({ kind: "ask" } & Ask)
  | ({ kind: "choose" } & Choice<string>)
  | ({ kind: "day" } & DayPick)
  | ({ kind: "time" } & TimePick);

type Dialogs = {
  confirm: (dialog: Confirm) => Promise<boolean>;
  ask: (dialog: Ask) => Promise<string | null>;
  pickDay: (dialog: DayPick) => Promise<string | null>;
  pickTime: (dialog: TimePick) => Promise<string | null>;
  choose: <T extends string>(dialog: Choice<T>) => Promise<T | null>;
};

const DialogContext = createContext<Dialogs | null>(null);

export function useDialog(): Dialogs {
  const dialogs = useContext(DialogContext);
  if (!dialogs) throw new Error("useDialog outside DialogProvider");
  return dialogs;
}

const ENTER = {
  duration: DURATIONS.slow,
  easing: Easing.bezier(...EASINGS.enter),
};
const EXIT = {
  duration: DURATIONS.base,
  easing: Easing.bezier(...EASINGS.exit),
};

export function DialogProvider({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<Shown | null>(null);
  // Each dialog is drawn fresh: one asked the moment another closed would
  // otherwise reuse the last one's component — a sheet already measured never
  // slid in again, and sat open off screen.
  const [serial, setSerial] = useState(0);
  const resolve = useRef<((answer: unknown) => void) | null>(null);
  const closing = useRef(false);
  // 0 is gone, 1 is fully open; everything on screen is drawn from it.
  const progress = useSharedValue(0);

  const open = useCallback(
    (dialog: Shown) => {
      // A dialog asked over another answers the first as cancelled.
      resolve.current?.(dialog.kind === "confirm" ? false : null);
      closing.current = false;
      progress.set(0);
      return new Promise<unknown>((done) => {
        resolve.current = done;
        setShown(dialog);
        // The question before a delete is felt as one.
        if (dialog.kind === "confirm" && dialog.destructive) haptic("warning");
        setSerial((count) => count + 1);
      });
    },
    [progress],
  );

  const finish = useCallback((answer: unknown) => {
    const done = resolve.current;
    resolve.current = null;
    setShown(null);
    done?.(answer);
  }, []);

  const close = useCallback(
    (answer: unknown) => {
      if (closing.current) return;
      closing.current = true;
      progress.set(withTiming(0, EXIT, () => scheduleOnRN(finish, answer)));
    },
    [progress, finish],
  );

  const cancelled = shown?.kind === "confirm" ? false : null;

  // Android's back button cancels, as it did a system dialog.
  useEffect(() => {
    if (!shown) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      close(cancelled);
      return true;
    });
    return () => sub.remove();
  }, [shown, close, cancelled]);

  const dialogs = useMemo<Dialogs>(
    () => ({
      confirm: (dialog) => open({ kind: "confirm", ...dialog }) as Promise<boolean>,
      ask: (dialog) => open({ kind: "ask", ...dialog }) as Promise<string | null>,
      pickDay: (dialog) => open({ kind: "day", ...dialog }) as Promise<string | null>,
      pickTime: (dialog) => open({ kind: "time", ...dialog }) as Promise<string | null>,
      choose: <T extends string>(dialog: Choice<T>) => open({ kind: "choose", ...dialog }) as Promise<T | null>,
    }),
    [open],
  );

  const backdrop = useAnimatedStyle(() => ({ opacity: progress.get() }));

  return (
    <DialogContext.Provider value={dialogs}>
      {children}
      {shown ? (
        <View className="absolute inset-0" style={{ zIndex: 1000 }}>
          <Animated.View className="absolute inset-0 bg-black/50" style={backdrop}>
            <Pressable accessibilityLabel={shown.cancelLabel} onPress={() => close(cancelled)} className="flex-1" />
          </Animated.View>
          {shown.kind === "confirm" ? (
            <ConfirmCard key={serial} dialog={shown} progress={progress} onAnswer={close} />
          ) : shown.kind === "ask" ? (
            <ConfirmCard key={serial} dialog={{ ...shown, ask: shown }} progress={progress} onAnswer={close} />
          ) : shown.kind === "day" ? (
            <DaySheet key={serial} dialog={shown} progress={progress} onAnswer={close} />
          ) : shown.kind === "time" ? (
            <TimeSheet key={serial} dialog={shown} progress={progress} onAnswer={close} />
          ) : (
            <ChoiceSheet key={serial} dialog={shown} progress={progress} onAnswer={close} />
          )}
        </View>
      ) : null}
    </DialogContext.Provider>
  );
}

/**
 * A question in the middle of the screen, the answers one under the other at
 * full width — easy to hit in gloves. Asking for a name, it carries the field
 * and lifts above the keyboard; its answer is the text, or null.
 */
function ConfirmCard({
  dialog,
  progress,
  onAnswer,
}: {
  dialog: Confirm & { ask?: Ask };
  progress: SharedValue<number>;
  onAnswer: (answer: boolean | string | null) => void;
}) {
  const ask = dialog.ask;
  const [text, setText] = useState(ask?.initial ?? "");
  const placeholder = useColor("muted-foreground");
  const yes = () => onAnswer(ask ? text.trim() : true);
  const no = () => onAnswer(ask ? null : false);

  useEffect(() => {
    progress.set(withTiming(1, ENTER));
  }, [progress]);

  const card = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scale: 0.96 + 0.04 * progress.get() }],
  }));

  return (
    <KeyboardAvoidingView behavior="padding" pointerEvents="box-none" className="flex-1 items-center justify-center px-gutter">
      <Animated.View
        accessibilityViewIsModal
        accessibilityRole="alert"
        className="w-full max-w-sm gap-stack-loose rounded-xl bg-popover p-card-pad"
        style={[raisedShadow, card]}
      >
        <View className="gap-2">
          <Text accessibilityRole="header" className="text-title-3 text-popover-foreground">
            {dialog.title}
          </Text>
          {dialog.body ? <Text className="text-callout text-muted-foreground">{dialog.body}</Text> : null}
        </View>
        {ask ? (
          <TextInput
            value={text}
            onChangeText={setText}
            accessibilityLabel={ask.label}
            placeholder={ask.placeholder}
            placeholderTextColor={placeholder}
            autoFocus
            selectTextOnFocus
            returnKeyType="done"
            onSubmitEditing={() => text.trim() && yes()}
            className="min-h-12 rounded-lg border border-input bg-field px-4 text-body text-foreground"
          />
        ) : null}
        <View className="gap-2">
          <Button
            label={dialog.confirmLabel}
            variant={dialog.destructive ? "danger" : "primary"}
            disabled={!!ask && !text.trim()}
            onPress={yes}
          />
          <Button label={dialog.cancelLabel} variant="secondary" onPress={no} />
        </View>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

/**
 * A choice of where something comes from: a sheet from the bottom edge, a row
 * per option with its icon. A long list (every folder of a job, say) scrolls,
 * and then only the top drags the sheet away.
 */
function ChoiceSheet({
  dialog,
  progress,
  onAnswer,
}: {
  dialog: Choice<string>;
  progress: SharedValue<number>;
  onAnswer: (value: string | null) => void;
}) {
  const ink = useColor("brand-ink");
  const danger = useColor("danger");
  const chip = brandWash(useColor("primary"))?.backgroundColor;
  const window = useWindowDimensions();
  const long = dialog.options.length > 6;

  const options = (
    <View>
      {dialog.options.map(({ value, label, icon: Icon, destructive, swatch }) => (
        <Pressable
          key={value}
          accessibilityRole="button"
          onPress={() => {
            haptic("select");
            onAnswer(value);
          }}
          className="min-h-14 flex-row items-center gap-3 rounded-lg px-1 active:bg-muted"
        >
          {swatch ? (
            <View className="size-10 items-center justify-center rounded-lg bg-muted">
              <View className="size-6 rounded-full border border-border" style={{ backgroundColor: swatch }} />
            </View>
          ) : (
            <View
              className={`size-10 items-center justify-center rounded-lg ${destructive ? "bg-danger-soft" : "bg-muted"}`}
              style={chip && !destructive ? { backgroundColor: chip } : undefined}
            >
              <Icon size={20} color={destructive ? danger : ink} />
            </View>
          )}
          <Text className={`flex-1 text-body ${destructive ? "text-danger" : "text-popover-foreground"}`}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );

  return (
    <Sheet title={dialog.title} progress={progress} onDismiss={() => onAnswer(null)} dragFromTop={long}>
      {long ? <ScrollView style={{ maxHeight: window.height * 0.5 }}>{options}</ScrollView> : options}
      <Button label={dialog.cancelLabel} variant="secondary" onPress={() => onAnswer(null)} />
    </Sheet>
  );
}
