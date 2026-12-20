/**
 * Nodo CRM's mark: the N of Nodo drawn as a graph — four nodes and the three
 * edges that join them, the last node in lilac, the one joining in. Pure
 * geometry on a 100 × 100 box, read wherever the mark is drawn: the app's
 * own drawing of it and its launch animation, the script that renders the
 * app's icons and splash (`apps/mobile/scripts/brand.ts`), and the web's
 * favicon and home-screen icon — so none of them can drift apart.
 */

export const MARK = {
  /** The box the geometry is drawn in. */
  view: 100,
  /** Nodo's violet, the tile's ground; white for the mark; lilac for the node that joins. */
  violet: "#6418c3",
  white: "#ffffff",
  lilac: "#d4a1f9",
  stroke: 8,
  radius: 7.5,
  /** In drawing order: up the left, across, up the right — the way the N is written. */
  nodes: [
    { x: 32, y: 70 },
    { x: 32, y: 30 },
    { x: 68, y: 70 },
    { x: 68, y: 30, joins: true },
  ],
  /** The tile's corners, as the kit's radius on the 100 box. */
  tileRadius: 23,
} as const;

/** The N as one stroke through the nodes, and its length — what a pulse travels along. */
export const MARK_PATH = MARK.nodes.map((node, index) => `${index ? "L" : "M"}${node.x} ${node.y}`).join(" ");
export const MARK_LENGTH = MARK.nodes.slice(1).reduce((length, node, index) => {
  const from = MARK.nodes[index];
  return length + Math.hypot(node.x - from.x, node.y - from.y);
}, 0);

type Paint = {
  /** The canvas side, in pixels. */
  size: number;
  /** The tile's colour, or none for a transparent ground. */
  ground?: string;
  /** Rounded corners on the ground (only where the system doesn't mask the icon itself). */
  rounded?: boolean;
  /** The mark's colour, and the joining node's. */
  ink?: string;
  accent?: string;
  /** How much of the box the mark takes: 1 as on the tile; less to sit inside Android's safe zone. */
  scale?: number;
};

/** The mark as an SVG document, at any size and in any colours. */
export function markSvg({ size, ground, rounded = false, ink = MARK.white, accent = MARK.lilac, scale = 1 }: Paint): string {
  const { view, stroke, radius, nodes, tileRadius } = MARK;
  const half = view / 2;
  const back = ground ? `<rect width="${view}" height="${view}" rx="${rounded ? tileRadius : 0}" fill="${ground}"/>` : "";
  const dots = nodes
    .map((node) => `<circle cx="${node.x}" cy="${node.y}" r="${radius}" fill="${"joins" in node ? accent : ink}"/>`)
    .join("");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${view} ${view}">`,
    back,
    `<g transform="translate(${half} ${half}) scale(${scale}) translate(${-half} ${-half})">`,
    `<path d="${MARK_PATH}" fill="none" stroke="${ink}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>`,
    dots,
    `</g></svg>`,
  ].join("");
}
