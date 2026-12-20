import type { ReactNode } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { DURATIONS, EASINGS } from "@nodo/tokens/motion";
import { Text } from "@/components/text";
import { raisedShadow } from "@/lib/surface";

const ENTER = { duration: DURATIONS.slow, easing: Easing.bezier(...EASINGS.enter) };

/**
 * The bottom sheet every dialog that isn't a question is drawn on: it
 * measures itself, slides up from exactly below the edge (or fades, with
 * reduced motion), and goes when dragged down a third of its height or
 * flicked. `progress` is the provider's — 0 gone, 1 open — so the backdrop
 * and the sheet move as one.
 *
 * What scrolls inside it (a long list, the hours of a day) would fight a drag
 * from anywhere, so `dragFromTop` keeps the drag to its grabber and title.
 */
export function Sheet({
  title,
  progress,
  onDismiss,
  dragFromTop = false,
  children,
}: {
  title: string;
  progress: SharedValue<number>;
  onDismiss: () => void;
  dragFromTop?: boolean;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  // Its own height, known after the first layout: until then it waits off screen.
  const height = useSharedValue(0);
  const drag = useSharedValue(0);

  const onLayout = (event: LayoutChangeEvent) => {
    const first = height.get() === 0;
    height.set(event.nativeEvent.layout.height);
    if (first) progress.set(withTiming(1, ENTER));
  };

  const pan = usePanGesture({
    activeOffsetY: [-10, 10],
    failOffsetX: [-20, 20],
    onUpdate: (event) => {
      "worklet";
      drag.set(Math.max(0, event.translationY));
    },
    onDeactivate: (event) => {
      "worklet";
      if (event.translationY > height.get() / 3 || event.velocityY > 800) scheduleOnRN(onDismiss);
      else drag.set(withTiming(0, ENTER));
    },
  });

  const style = useAnimatedStyle(() => {
    if (height.get() === 0) return { opacity: 0 };
    const travel = reduced ? 0 : (1 - progress.get()) * height.get();
    return { opacity: reduced ? progress.get() : 1, transform: [{ translateY: travel + drag.get() }] };
  });

  const header = (
    <View className="gap-stack">
      <View className="h-1 w-10 self-center rounded-full bg-muted" />
      <Text accessibilityRole="header" className="px-1 pt-1 text-headline text-popover-foreground">
        {title}
      </Text>
    </View>
  );
  const surface = {
    onLayout,
    accessibilityViewIsModal: true,
    className: "gap-stack rounded-t-2xl bg-popover px-gutter pt-2",
    style: [raisedShadow, { paddingBottom: insets.bottom + 16 }, style],
  };

  return (
    <View pointerEvents="box-none" className="flex-1 justify-end">
      {dragFromTop ? (
        <Animated.View {...surface}>
          <GestureDetector gesture={pan}>{header}</GestureDetector>
          {children}
        </Animated.View>
      ) : (
        <GestureDetector gesture={pan}>
          <Animated.View {...surface}>
            {header}
            {children}
          </Animated.View>
        </GestureDetector>
      )}
    </View>
  );
}
