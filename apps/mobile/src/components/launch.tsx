import { Canvas, Circle, Group, Path, Rect, Skia, useClock } from "@shopify/react-native-skia";
import { MARK, MARK_LENGTH, MARK_PATH } from "@nodo/tokens/mark";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import Animated, { Easing, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { clamp01, easeInOut, easeOut, LAUNCH, networkAt, networkNodes, networkStrength } from "@/lib/launch";

// The system's splash stays up until this has drawn its first frame over it.
void SplashScreen.preventAutoHideAsync().catch(() => {});

/** The splash's image width (app.json): the mark is drawn at it, so the first frame is the splash's. */
const BOX = 200;
/** A pulse's length along the N, in the mark's units. */
const DASH = 18;
const MARK_SKPATH = Skia.Path.MakeFromSVGString(MARK_PATH)!;

/**
 * The way in. The system shows the mark on Nodo's violet while the app
 * loads; this takes over from exactly that frame — same colour, same size,
 * same place — so nothing jumps. Behind the mark a network rises, its nodes
 * as the mark's are (three white to one lilac), drifting and joining as they
 * pass; a pulse runs along the N into the lilac node, which answers with a
 * ripple; and once the app is ready (`ready`: the session read from the
 * phone) it opens from the mark outwards — the violet, the network and the
 * mark cut away by a circle that grows until the app is all there is.
 *
 * One Skia canvas draws it all, so the opening cuts everything at once. The
 * timeline and the network are `lib/launch.ts`. With reduced motion there is
 * no network, no pulse and no opening: the mark, then a fade.
 */
export function Launch({ ready }: { ready: boolean }) {
  const reduced = useReducedMotion();
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [played, setPlayed] = useState(false);
  const [gone, setGone] = useState(false);
  const clock = useClock();
  const leave = useSharedValue(0);
  const nodes = useMemo(() => networkNodes(), []);
  const width = size?.width ?? 0;
  const height = size?.height ?? 0;

  useEffect(() => {
    const timer = setTimeout(() => setPlayed(true), reduced ? 0 : LAUNCH.shortest);
    return () => clearTimeout(timer);
  }, [reduced]);

  // The system's splash goes once this canvas has a frame to put in its place.
  useEffect(() => {
    if (!size) return;
    const frame = requestAnimationFrame(() => void SplashScreen.hideAsync().catch(() => {}));
    return () => cancelAnimationFrame(frame);
  }, [size]);

  useEffect(() => {
    if (!ready || !played) return;
    leave.set(
      withTiming(1, { duration: reduced ? 200 : LAUNCH.openFor, easing: Easing.bezier(0.2, 0, 0, 1) }, (finished) => {
        if (finished) scheduleOnRN(setGone, true);
      }),
    );
  }, [ready, played, reduced, leave]);

  const time = useDerivedValue(() => (reduced ? 0 : clock.get()));

  // The network: links in three strengths, white nodes, lilac nodes — five paths a frame.
  const network = useDerivedValue(() => {
    const { points, links } = networkAt(nodes, time.get(), width, height);
    // Paths are immutable in Skia 2: built, then handed over.
    const near = Skia.PathBuilder.Make();
    const mid = Skia.PathBuilder.Make();
    const far = Skia.PathBuilder.Make();
    for (const link of links) {
      const path = link.strength > 0.66 ? near : link.strength > 0.33 ? mid : far;
      path.moveTo(points[link.from].x, points[link.from].y);
      path.lineTo(points[link.to].x, points[link.to].y);
    }
    const white = Skia.PathBuilder.Make();
    const lilac = Skia.PathBuilder.Make();
    for (const point of points) (point.lilac ? lilac : white).addCircle(point.x, point.y, point.r);
    return { near: near.detach(), mid: mid.detach(), far: far.detach(), white: white.detach(), lilac: lilac.detach() };
  });
  const near = useDerivedValue(() => network.get().near);
  const mid = useDerivedValue(() => network.get().mid);
  const far = useDerivedValue(() => network.get().far);
  const whiteNodes = useDerivedValue(() => network.get().white);
  const lilacNodes = useDerivedValue(() => network.get().lilac);
  const strength = useDerivedValue(() => (reduced ? 0 : networkStrength(time.get())));
  const lilacStrength = useDerivedValue(() => Math.min(1, strength.get()));

  // The pulse: a short stretch of lilac light, trimmed out of the N as it travels it.
  const travel = useDerivedValue(() => easeInOut(clamp01((time.get() - LAUNCH.pulseFrom) / LAUNCH.pulseFor)));
  const pulseEnd = useDerivedValue(() => clamp01((travel.get() * (MARK_LENGTH + DASH)) / MARK_LENGTH));
  const pulseStart = useDerivedValue(() => clamp01((travel.get() * (MARK_LENGTH + DASH) - DASH) / MARK_LENGTH));
  const pulseOpacity = useDerivedValue(() => (travel.get() > 0 && travel.get() < 1 ? 1 : 0));

  // The lilac node's answer.
  const answer = useDerivedValue(() => easeOut(clamp01((time.get() - LAUNCH.rippleFrom) / LAUNCH.rippleFor)));
  const rippleRadius = useDerivedValue(() => MARK.radius + answer.get() * 16);
  const rippleOpacity = useDerivedValue(() => (answer.get() > 0 && answer.get() < 1 ? 0.8 * (1 - answer.get()) : 0));

  // The opening: a hole from the mark's centre out past the corners; the mark swells a little as it goes.
  const hole = useDerivedValue(() => {
    const radius = reduced ? 0 : leave.get() * Math.hypot(width, height) * 0.55;
    return radius > 0 ? Skia.Path.Circle(width / 2, height / 2, radius) : Skia.Path.Make();
  });
  const swell = useDerivedValue(() => [{ scale: 1 + (reduced ? 0 : 0.1) * leave.get() }]);
  const fade = useAnimatedStyle(() => ({ opacity: reduced ? 1 - leave.get() : 1 }));

  if (gone) return null;
  const { violet, white, lilac, stroke, radius, nodes: markNodes } = MARK;
  const joining = markNodes[markNodes.length - 1];

  return (
    <Animated.View
      accessible
      accessibilityLabel="Nodo CRM"
      // Covers the app until it opens, then lets touches through.
      pointerEvents={ready && played ? "none" : "auto"}
      style={[StyleSheet.absoluteFill, { zIndex: 1000 }, fade]}
      onLayout={(event: LayoutChangeEvent) => setSize(event.nativeEvent.layout)}
    >
      <StatusBar style="light" />
      {size ? (
        <Canvas style={StyleSheet.absoluteFill}>
          <Group clip={hole} invertClip>
            <Rect x={0} y={0} width={width} height={height} color={violet} />
            <Group opacity={strength}>
              <Path path={far} style="stroke" strokeWidth={1} color="rgba(255,255,255,0.06)" />
              <Path path={mid} style="stroke" strokeWidth={1} color="rgba(255,255,255,0.12)" />
              <Path path={near} style="stroke" strokeWidth={1} color="rgba(255,255,255,0.2)" />
              <Path path={whiteNodes} color="rgba(255,255,255,0.45)" />
            </Group>
            <Path path={lilacNodes} color={lilac} opacity={lilacStrength} />
            <Group transform={[{ translateX: width / 2 - BOX / 2 }, { translateY: height / 2 - BOX / 2 }, { scale: BOX / MARK.view }]}>
              <Group origin={{ x: MARK.view / 2, y: MARK.view / 2 }} transform={swell}>
                <Path path={MARK_SKPATH} style="stroke" strokeWidth={stroke} strokeCap="round" strokeJoin="round" color={white} />
                <Path
                  path={MARK_SKPATH}
                  style="stroke"
                  strokeWidth={stroke}
                  strokeCap="round"
                  strokeJoin="round"
                  color={lilac}
                  start={pulseStart}
                  end={pulseEnd}
                  opacity={pulseOpacity}
                />
                {markNodes.map((node) => (
                  <Circle key={`${node.x}-${node.y}`} cx={node.x} cy={node.y} r={radius} color={"joins" in node ? lilac : white} />
                ))}
                <Circle cx={joining.x} cy={joining.y} r={rippleRadius} style="stroke" strokeWidth={2.5} color={lilac} opacity={rippleOpacity} />
              </Group>
            </Group>
          </Group>
        </Canvas>
      ) : (
        // Before the canvas has a size: the splash's violet, so the first frame is still the system's.
        <View style={[StyleSheet.absoluteFill, { backgroundColor: violet }]} />
      )}
    </Animated.View>
  );
}
