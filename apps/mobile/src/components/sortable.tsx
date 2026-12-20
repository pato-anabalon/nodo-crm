import { GripVertical } from "lucide-react-native";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { View } from "react-native";
import { GestureDetector, ScrollView, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { DURATIONS, EASINGS } from "@nodo/tokens/motion";
import { Text } from "@/components/text";
import { useColor } from "@/lib/brand";
import { haptic } from "@/lib/haptics";
import { cardShadow, raisedShadow } from "@/lib/surface";

/**
 * Rows put in order by dragging, as the web's dnd-kit lists are. Each row is
 * one line at a fixed height, so where a finger is says which slot it is over
 * with no measuring; the rest make room as it passes. The handle is what
 * drags — a row is still a row to scroll past — and a screen reader gets
 * "move up" and "move down" on each instead.
 *
 * The order goes to `onReorder` once, when the row is let go, and only if it
 * changed. What comes back in `items` is the truth: a refused order put back
 * by the cache moves the rows back.
 */
const ROW = 56;
const MOVE = { duration: DURATIONS.base, easing: Easing.bezier(...EASINGS.enter) };

type Positions = Record<string, number>;

function slots(ids: string[]): Positions {
  return Object.fromEntries(ids.map((id, index) => [id, index]));
}

function moved(positions: Positions, id: string, to: number): Positions {
  "worklet";
  const from = positions[id];
  const next: Positions = {};
  for (const key of Object.keys(positions)) {
    const at = positions[key];
    if (key === id) next[key] = to;
    else if (from < to && at > from && at <= to) next[key] = at - 1;
    else if (from > to && at >= to && at < from) next[key] = at + 1;
    else next[key] = at;
  }
  return next;
}

function orderOf(positions: Positions): string[] {
  return Object.keys(positions).sort((a, b) => positions[a] - positions[b]);
}

export function SortableList<T>({
  items,
  keyOf,
  labelOf,
  onReorder,
  moveUpLabel,
  moveDownLabel,
  dragLabel,
}: {
  items: T[];
  keyOf: (item: T) => string;
  labelOf: (item: T) => string;
  onReorder: (ids: string[]) => void;
  moveUpLabel: string;
  moveDownLabel: string;
  dragLabel: (item: T) => string;
}) {
  const ids = useMemo(() => items.map(keyOf), [items, keyOf]);
  const positions = useSharedValue<Positions>(slots(ids));
  const [dragging, setDragging] = useState(false);
  const joined = ids.join(",");

  // What the server (or the cache before it) says is the order.
  useEffect(() => {
    positions.set(slots(joined ? joined.split(",") : []));
  }, [joined, positions]);

  const commit = (order: string[]) => {
    haptic("tap");
    setDragging(false);
    if (order.join(",") !== joined) onReorder(order);
  };

  const step = (id: string, by: number) => {
    const order = [...ids];
    const from = order.indexOf(id);
    const to = from + by;
    if (to < 0 || to >= order.length) return;
    order.splice(to, 0, ...order.splice(from, 1));
    onReorder(order);
  };

  return (
    <ScrollView scrollEnabled={!dragging} contentContainerClassName="px-gutter pb-section pt-stack">
      <View className="rounded-xl border border-muted bg-card" style={[cardShadow, { height: ids.length * ROW }]}>
        {items.map((item) => {
          const id = keyOf(item);
          return (
            <Row
              key={id}
              id={id}
              count={ids.length}
              positions={positions}
              label={labelOf(item)}
              dragLabel={dragLabel(item)}
              onStart={() => {
                haptic("lift");
                setDragging(true);
              }}
              onDrop={commit}
              actions={[
                { name: "moveUp", label: moveUpLabel },
                { name: "moveDown", label: moveDownLabel },
              ]}
              onAction={(name) => step(id, name === "moveUp" ? -1 : 1)}
            />
          );
        })}
      </View>
    </ScrollView>
  );
}

function Row({
  id,
  count,
  positions,
  label,
  dragLabel,
  onStart,
  onDrop,
  actions,
  onAction,
}: {
  id: string;
  count: number;
  positions: SharedValue<Positions>;
  label: string;
  dragLabel: string;
  onStart: () => void;
  onDrop: (order: string[]) => void;
  actions: { name: string; label: string }[];
  onAction: (name: string) => void;
}) {
  const muted = useColor("muted-foreground");
  const y = useSharedValue((positions.get()[id] ?? 0) * ROW);
  const start = useSharedValue(0);
  const active = useSharedValue(false);

  // Every row but the one held goes to its slot whenever the order changes.
  useAnimatedReaction(
    () => positions.get()[id],
    (slot, previous) => {
      if (slot !== previous && slot !== undefined && !active.get()) y.set(withTiming(slot * ROW, MOVE));
    },
  );

  const pan = usePanGesture({
    onActivate: () => {
      "worklet";
      active.set(true);
      start.set(y.get());
      scheduleOnRN(onStart);
    },
    onUpdate: (event) => {
      "worklet";
      const at = Math.min(Math.max(start.get() + event.translationY, 0), (count - 1) * ROW);
      y.set(at);
      const slot = Math.round(at / ROW);
      if (slot !== positions.get()[id]) {
        positions.set(moved(positions.get(), id, slot));
        // A click each time the row passes into a new place, as a picker wheel does.
        scheduleOnRN(haptic, "select");
      }
    },
    onDeactivate: () => {
      "worklet";
      active.set(false);
      y.set(withTiming(positions.get()[id] * ROW, MOVE));
      scheduleOnRN(onDrop, orderOf(positions.get()));
    },
  });

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: y.get() }, { scale: withTiming(active.get() ? 1.02 : 1, MOVE) }],
    zIndex: active.get() ? 1 : 0,
  }));
  const lifted = useAnimatedStyle(() => ({ opacity: withTiming(active.get() ? 1 : 0, MOVE) }));

  return (
    <Animated.View
      accessible
      accessibilityLabel={label}
      accessibilityActions={actions}
      onAccessibilityAction={(event) => onAction(event.nativeEvent.actionName)}
      className="absolute inset-x-0 top-0 flex-row items-center"
      style={[{ height: ROW }, style]}
    >
      <Animated.View pointerEvents="none" className="absolute inset-0 rounded-lg bg-popover" style={[raisedShadow, lifted]} />
      <Text className="flex-1 pl-card-pad text-body text-card-foreground" numberOfLines={1}>
        {label}
      </Text>
      <GestureDetector gesture={pan}>
        <Animated.View accessibilityLabel={dragLabel} className="h-full w-14 items-center justify-center">
          <GripVertical size={22} color={muted} />
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

/** Said above the rows: how it works, since a handle alone doesn't. */
export function SortHint({ children }: { children: ReactNode }) {
  return <Text className="px-gutter pt-stack text-footnote text-muted-foreground">{children}</Text>;
}
