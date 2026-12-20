/**
 * Renders Nodo CRM's icons and splash from the mark's one geometry
 * (`@nodo/tokens/mark`) into `assets/brand/`. Run it after changing the mark:
 *
 *   pnpm --filter mobile brand
 *
 * - `icon.png` — the store icon and iOS's light one: the violet tile, square,
 *   since iOS and the stores round the corners themselves.
 * - `icon-dark.png`, `icon-tinted.png` — iOS 18's dark and tinted icons: the
 *   mark on a clear ground, which the system paints behind; tinted in greys.
 * - `adaptive-foreground.png`, `adaptive-monochrome.png` — Android's
 *   adaptive icon, the violet coming from `backgroundColor`. Only the middle
 *   two thirds of the canvas show, and a launcher's mask may cut to a circle,
 *   so the mark is drawn smaller to sit inside the safe zone.
 * - `splash.png` — the mark alone, white and lilac, for the splash's violet;
 *   the launch animation starts from exactly this frame.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { MARK, markSvg } from "@nodo/tokens/mark";

const out = join(__dirname, "..", "assets", "brand");
mkdirSync(out, { recursive: true });

// The adaptive canvas is 108 dp and 72 of them show: two thirds.
const SAFE = 72 / 108;

const files: [string, Parameters<typeof markSvg>[0]][] = [
  ["icon.png", { size: 1024, ground: MARK.violet }],
  ["icon-dark.png", { size: 1024 }],
  ["icon-tinted.png", { size: 1024, ink: "#ffffff", accent: "#c4c4c4" }],
  ["adaptive-foreground.png", { size: 1024, scale: SAFE }],
  ["adaptive-monochrome.png", { size: 1024, scale: SAFE, accent: MARK.white }],
  ["splash.png", { size: 1024 }],
];

for (const [name, paint] of files) {
  const png = new Resvg(markSvg(paint), { fitTo: { mode: "width", value: paint.size } }).render().asPng();
  writeFileSync(join(out, name), png);
  console.log(`assets/brand/${name}`);
}
