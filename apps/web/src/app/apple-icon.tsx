import { ImageResponse } from "next/og";
import { MARK, markSvg } from "@nodo/tokens/mark";
import { svgDataUri } from "@/modules/marketing/brand-mark";

const SIZE = 180;
export const size = { width: SIZE, height: SIZE };
export const contentType = "image/png";

/**
 * The home-screen icon: the app's own icon, square and filled — iOS rounds
 * the corners itself.
 */
export default function AppleIcon() {
  return new ImageResponse(<img src={svgDataUri(markSvg({ size: SIZE, ground: MARK.violet }))} width={SIZE} height={SIZE} alt="" />, size);
}
