import { ImageResponse } from "next/og";
import { MARK, markSvg } from "@nodo/tokens/mark";
import { svgDataUri } from "@/modules/marketing/brand-mark";

const SIZE = 32;
export const size = { width: SIZE, height: SIZE };
export const contentType = "image/png";

/**
 * The tab's icon: Nodo CRM's mark on its violet tile, the same geometry the
 * app's icon is rendered from (`@nodo/tokens/mark`). Rounded here, since a
 * browser tab doesn't round it the way a phone does.
 */
export default function Icon() {
  return new ImageResponse(
    <img src={svgDataUri(markSvg({ size: SIZE, ground: MARK.violet, rounded: true }))} width={SIZE} height={SIZE} alt="" />,
    size,
  );
}
