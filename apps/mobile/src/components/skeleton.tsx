import type { LucideIcon } from "lucide-react-native";
import { useEffect, type ReactNode } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { Text } from "@/components/text";
import { useColor } from "@/lib/brand";
import { cardShadow } from "@/lib/surface";
import { useTileSize } from "./files";

/**
 * What a screen shows while it loads. A spinner said only "wait"; a skeleton
 * has the shape of what is coming, so the screen doesn't jump when it lands,
 * and nothing that can be pressed — a "+", a menu, a tick — is drawn before
 * the permissions that decide it have arrived.
 *
 * The whole shape breathes as one, slowly; with reduced motion it holds still.
 */
function Pulse({ children, className }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (reduced) return;
    opacity.set(withRepeat(withTiming(0.45, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true));
    return () => cancelAnimation(opacity);
  }, [opacity, reduced]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return (
    <Animated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" className={className} style={style}>
      {children}
    </Animated.View>
  );
}

/** One grey block. */
export function Bone({ className = "" }: { className?: string }) {
  return <View className={`rounded-md bg-muted ${className}`} />;
}

/** Two lines of a row: a title and something under it, at widths that vary so it doesn't read as a grid. */
function Lines({ index = 0 }: { index?: number }) {
  const widths = ["w-3/4", "w-2/3", "w-4/5", "w-1/2"];
  return (
    <View className="flex-1 gap-2">
      <Bone className={`h-4 ${widths[index % widths.length]}`} />
      <Bone className="h-3 w-1/3" />
    </View>
  );
}

/** Rows in one card — people, the lines of a list — or, `flat`, straight on the page between rules, as the bell's are. */
export function ListSkeleton({
  rows = 6,
  leading = "none",
  inset = true,
  flat = false,
}: {
  rows?: number;
  leading?: "none" | "avatar" | "icon" | "dot";
  inset?: boolean;
  flat?: boolean;
}) {
  if (flat) {
    return (
      <Pulse>
        {Array.from({ length: rows }, (_, index) => (
          <View key={index}>
            {index ? <View className="ml-gutter h-px bg-border" /> : null}
            <View className="min-h-16 flex-row items-start gap-3 px-gutter py-3">
              {leading === "dot" ? <Bone className="mt-2 size-2 rounded-full" /> : null}
              <Lines index={index} />
            </View>
          </View>
        ))}
      </Pulse>
    );
  }
  return (
    <Pulse className={inset ? "px-gutter pt-stack" : ""}>
      <View className="overflow-hidden rounded-xl border border-muted bg-card" style={cardShadow}>
        {Array.from({ length: rows }, (_, index) => (
          <View key={index} className={`min-h-16 flex-row items-center gap-3 px-card-pad py-3 ${index ? "border-t border-border" : ""}`}>
            {leading === "avatar" ? (
              <Bone className="size-9 rounded-full" />
            ) : leading === "icon" ? (
              <Bone className="size-10 rounded-lg" />
            ) : null}
            <Lines index={index} />
          </View>
        ))}
      </View>
    </Pulse>
  );
}

/** Cards one under the other: jobs, posts, lines of the scope. */
export function CardsSkeleton({ count = 5, inset = true }: { count?: number; inset?: boolean }) {
  return (
    <Pulse className={`gap-stack ${inset ? "px-gutter pt-stack" : ""}`}>
      {Array.from({ length: count }, (_, index) => (
        <View key={index} className="min-h-20 justify-center rounded-xl border border-muted bg-card px-card-pad py-3" style={cardShadow}>
          <Lines index={index} />
        </View>
      ))}
    </Pulse>
  );
}

/** Headed groups of rows: lists of to-dos, days of the agenda. */
export function SectionsSkeleton({ sections = 3, rows = 2, pager = false }: { sections?: number; rows?: number; pager?: boolean }) {
  return (
    <Pulse className="gap-section px-gutter pt-stack">
      {/* The agenda's four weeks, with the arrows either side. */}
      {pager ? (
        <View className="flex-row items-center gap-1">
          <Bone className="size-12 rounded-xl" />
          <View className="flex-1 items-center">
            <Bone className="h-5 w-1/2" />
          </View>
          <Bone className="size-12 rounded-xl" />
        </View>
      ) : null}
      {Array.from({ length: sections }, (_, section) => (
        <View key={section} className="gap-stack">
          <Bone className="h-5 w-2/5" />
          <View className="overflow-hidden rounded-xl border border-muted bg-card" style={cardShadow}>
            {Array.from({ length: rows }, (_, index) => (
              <View
                key={index}
                className={`min-h-14 flex-row items-center gap-3 px-card-pad py-3 ${index ? "border-t border-border" : ""}`}
              >
                <Bone className="size-6 rounded-full" />
                <Lines index={section + index} />
              </View>
            ))}
          </View>
        </View>
      ))}
    </Pulse>
  );
}

/** One thing on its own: a to-do, a post, an event — its title, its facts, its words, its conversation. */
export function DetailSkeleton() {
  return (
    <Pulse className="gap-section px-gutter pt-stack">
      <View className="gap-3">
        <Bone className="h-7 w-4/5" />
        <Bone className="h-4 w-2/5" />
      </View>
      <View className="gap-3 rounded-xl border border-muted bg-card p-card-pad" style={cardShadow}>
        <Bone className="h-3 w-1/4" />
        <Bone className="h-4 w-1/2" />
        <Bone className="mt-2 h-3 w-1/4" />
        <Bone className="h-4 w-2/5" />
      </View>
      <View className="gap-2.5">
        <Bone className="h-4 w-full" />
        <Bone className="h-4 w-11/12" />
        <Bone className="h-4 w-4/5" />
      </View>
      <View className="gap-stack">
        <Bone className="h-5 w-1/3" />
        {[0, 1].map((index) => (
          <View key={index} className="flex-row gap-3">
            <Bone className="size-8 rounded-full" />
            <Lines index={index + 1} />
          </View>
        ))}
      </View>
    </Pulse>
  );
}

/** A form opening: labels and fields, and the button under them. */
export function FormSkeleton({ fields = 4 }: { fields?: number }) {
  return (
    <Pulse className="gap-stack-loose px-gutter pt-stack-loose">
      {Array.from({ length: fields }, (_, index) => (
        <View key={index} className="gap-1.5">
          <Bone className="h-3 w-1/4" />
          <Bone className={`rounded-lg ${index === fields - 1 ? "h-28" : "h-12"} w-full`} />
        </View>
      ))}
      <Bone className="mt-stack h-12 w-full rounded-lg" />
    </Pulse>
  );
}

/**
 * Docs: the kind filter at the top, folders, then the tiles of the files at
 * the very size the grid will draw them (`useTileSize`), so the edges line up.
 */
export function GridSkeleton({ filters = false }: { filters?: boolean }) {
  const tile = useTileSize();
  return (
    <Pulse className="gap-section px-gutter pt-stack">
      {filters ? <Bone className="h-12 w-full rounded-xl" /> : null}
      <View className="overflow-hidden rounded-xl border border-muted bg-card" style={cardShadow}>
        {[0, 1].map((index) => (
          <View key={index} className={`min-h-16 flex-row items-center gap-3 px-card-pad py-3 ${index ? "border-t border-border" : ""}`}>
            <Bone className="size-6 rounded-md" />
            <Lines index={index} />
          </View>
        ))}
      </View>
      <View className="flex-row flex-wrap gap-2">
        {Array.from({ length: 6 }, (_, index) => (
          <View key={index} className="rounded-lg bg-muted" style={{ width: tile, height: tile }} />
        ))}
      </View>
    </Pulse>
  );
}

/** The Message Board: the category chips, then posts — a badge, a title, a line of it, who and when. */
export function BoardSkeleton() {
  return (
    <Pulse className="gap-stack-loose pt-stack">
      <View className="flex-row gap-2 px-gutter">
        {["w-14", "w-28", "w-24", "w-20"].map((width) => (
          <Bone key={width} className={`h-11 rounded-full ${width}`} />
        ))}
      </View>
      <View className="gap-stack px-gutter">
        {[0, 1, 2].map((index) => (
          <View key={index} className="gap-2.5 rounded-xl border border-muted bg-card p-card-pad" style={cardShadow}>
            <Bone className="h-5 w-24 rounded-sm" />
            <Bone className={`h-5 ${index % 2 ? "w-3/5" : "w-4/5"}`} />
            <Bone className="h-4 w-full" />
            <Bone className="h-4 w-2/3" />
            <View className="flex-row items-center gap-2 pt-1">
              <Bone className="size-[22px] rounded-full" />
              <Bone className="h-3 w-1/3" />
            </View>
          </View>
        ))}
      </View>
    </Pulse>
  );
}

/** The chat: messages from either side, the newest at the bottom by the box. */
export function ChatSkeleton() {
  const bubbles = [
    { mine: false, width: "w-3/5" },
    { mine: true, width: "w-1/2" },
    { mine: false, width: "w-2/3" },
    { mine: false, width: "w-2/5" },
    { mine: true, width: "w-3/5" },
  ];
  return (
    <Pulse className="flex-1 justify-end gap-stack px-gutter pb-stack">
      {bubbles.map((bubble, index) => (
        <View key={index} className={`flex-row items-end gap-2 ${bubble.mine ? "justify-end" : ""}`}>
          {bubble.mine ? null : <Bone className="size-8 rounded-full" />}
          <Bone className={`h-12 rounded-2xl ${bubble.width}`} />
        </View>
      ))}
    </Pulse>
  );
}

/**
 * The web's "Preparing your job": a ring turning in the company's colour
 * around its icon, with what is being got ready — for the screens worth more
 * than a skeleton, the way into a job.
 */
export function BrandedLoader({ icon: Icon, title, subtitle }: { icon: LucideIcon; title: string; subtitle: string }) {
  const reduced = useReducedMotion();
  const turn = useSharedValue(0);
  const ink = useColor("primary-foreground");
  const primary = useColor("primary");

  useEffect(() => {
    if (reduced) return;
    turn.set(withRepeat(withTiming(1, { duration: 1000, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(turn);
  }, [turn, reduced]);

  const ring = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get() * 360}deg` }] }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={title}
      className="flex-1 items-center justify-center gap-6 px-gutter py-section"
    >
      <View className="size-28 items-center justify-center">
        <View className="absolute inset-0 rounded-full border-4 opacity-15" style={{ borderColor: primary }} />
        {/* One side of the ring coloured: turning, it reads as the arc that chases itself. */}
        <Animated.View
          className="absolute inset-0 rounded-full border-4"
          style={[{ borderColor: "transparent", borderTopColor: primary }, ring]}
        />
        <View className="size-16 items-center justify-center rounded-full bg-primary">
          <Icon size={28} color={ink} />
        </View>
      </View>
      <View className="items-center gap-1.5">
        <Text className="text-center text-title-3 text-foreground">{title}</Text>
        <Text className="text-center text-callout text-muted-foreground">{subtitle}</Text>
      </View>
    </View>
  );
}
