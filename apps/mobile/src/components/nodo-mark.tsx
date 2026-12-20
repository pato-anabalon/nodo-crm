import { View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { Text } from "@/components/text";
import { MARK, MARK_PATH } from "@nodo/tokens/mark";

/**
 * Nodo CRM's mark, drawn from the same geometry as the icon and the splash
 * (`@nodo/tokens/mark`): on its violet tile by default, or bare (`tile={false}`) to
 * sit on a violet of the screen's own.
 */
export function NodoMark({ size, tile = true }: { size: number; tile?: boolean }) {
  const { view, violet, white, lilac, stroke, radius, nodes, tileRadius } = MARK;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${view} ${view}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {tile ? <Rect width={view} height={view} rx={tileRadius} fill={violet} /> : null}
      <Path d={MARK_PATH} fill="none" stroke={white} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
      {nodes.map((node) => (
        <Circle key={`${node.x}-${node.y}`} cx={node.x} cy={node.y} r={radius} fill={"joins" in node ? lilac : white} />
      ))}
    </Svg>
  );
}

/** The mark with the name beside it — "Nodo" and, quieter, in the brand's ink, "CRM". */
export function NodoLockup({ size = 40 }: { size?: number }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Nodo CRM" className="flex-row items-center gap-2.5">
      <NodoMark size={size} />
      <Text className="text-title-2 text-foreground">
        Nodo <Text className="font-semibold text-brand-ink">CRM</Text>
      </Text>
    </View>
  );
}
