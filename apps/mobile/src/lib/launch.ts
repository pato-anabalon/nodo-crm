/**
 * The way in, as numbers: when each part of it plays, and the network of
 * nodes drifting behind the mark. Pure — the launch screen draws from it on
 * the UI thread (each helper is a worklet), and the shape of the network is
 * checked here without a phone.
 */

/** When each part plays, in ms from the first frame. */
export const LAUNCH = {
  /** The network rises out of the plain violet the system showed. */
  netFrom: 100,
  netFor: 400,
  /** The pulse runs along the N, first node to last. */
  pulseFrom: 150,
  pulseFor: 600,
  /** The lilac node answers, and the network brightens with it. */
  rippleFrom: 700,
  rippleFor: 500,
  /** Played through, so it is never cut short by a fast start. */
  shortest: 1200,
  /** The app opens from the mark outwards. */
  openFor: 420,
} as const;

export function clamp01(value: number): number {
  "worklet";
  return Math.min(1, Math.max(0, value));
}

export function easeOut(value: number): number {
  "worklet";
  return 1 - Math.pow(1 - value, 3);
}

export function easeInOut(value: number): number {
  "worklet";
  return value < 0.5 ? 4 * value * value * value : 1 - Math.pow(-2 * value + 2, 3) / 2;
}

export type NetNode = { x: number; y: number; vx: number; vy: number; r: number; lilac: boolean };

/**
 * The network's nodes, the same scatter every launch: positions across the
 * screen as fractions, a slow drift, and — as in the mark — three white
 * nodes to every lilac one, the lilac ones larger.
 */
export function networkNodes(count = 26, seed = 7): NetNode[] {
  let state = seed;
  const random = () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
  return Array.from({ length: count }, (_, index) => {
    const lilac = index % 4 === 3;
    return {
      x: random(),
      y: random(),
      vx: (random() - 0.5) * 0.05,
      vy: (random() - 0.5) * 0.05,
      r: lilac ? 3.6 + random() * 1.6 : 2 + random() * 2,
      lilac,
    };
  });
}

/** How strongly the network shows at `t`: risen from nothing, then brighter while the lilac node answers. */
export function networkStrength(t: number): number {
  "worklet";
  const risen = clamp01((t - LAUNCH.netFrom) / LAUNCH.netFor);
  const answer = Math.sin(clamp01((t - LAUNCH.rippleFrom) / LAUNCH.rippleFor) * Math.PI);
  return risen * (1 + 0.5 * answer);
}

/**
 * Where the nodes are at `t` on a screen of `width` × `height`, wrapping
 * round its edges, and which pairs are near enough to join — a link
 * stronger the closer they are, out to about a third of the width.
 */
export function networkAt(nodes: NetNode[], t: number, width: number, height: number) {
  "worklet";
  const seconds = t / 1000;
  const wrap = (value: number) => ((value % 1) + 1) % 1;
  const points = nodes.map((node) => ({
    x: wrap(node.x + node.vx * seconds) * width,
    y: wrap(node.y + node.vy * seconds) * height,
    r: node.r,
    lilac: node.lilac,
  }));
  const reach = width * 0.37;
  const links: { from: number; to: number; strength: number }[] = [];
  for (let a = 0; a < points.length; a++) {
    for (let b = a + 1; b < points.length; b++) {
      const distance = Math.hypot(points[a].x - points[b].x, points[a].y - points[b].y);
      if (distance < reach) links.push({ from: a, to: b, strength: 1 - distance / reach });
    }
  }
  return { points, links };
}
