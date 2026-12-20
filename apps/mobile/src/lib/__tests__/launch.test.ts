import { LAUNCH, networkAt, networkNodes, networkStrength } from "../launch";

describe("the network behind the mark", () => {
  it("is the same scatter every launch", () => {
    expect(networkNodes()).toEqual(networkNodes());
  });

  it("has three white nodes to every lilac one, the lilac ones larger", () => {
    const nodes = networkNodes(24);
    const lilac = nodes.filter((node) => node.lilac);
    expect(lilac).toHaveLength(6);
    expect(Math.min(...lilac.map((node) => node.r))).toBeGreaterThanOrEqual(3.6);
    expect(Math.max(...nodes.filter((node) => !node.lilac).map((node) => node.r))).toBeLessThanOrEqual(4);
  });

  it("keeps every node on the screen as it drifts", () => {
    const { points } = networkAt(networkNodes(), 60_000, 390, 844);
    expect(points.every((point) => point.x >= 0 && point.x < 390 && point.y >= 0 && point.y < 844)).toBe(true);
  });

  it("joins only nodes within reach, stronger the closer", () => {
    const nodes = [
      { x: 0.1, y: 0.1, vx: 0, vy: 0, r: 2, lilac: false },
      { x: 0.2, y: 0.1, vx: 0, vy: 0, r: 2, lilac: false },
      { x: 0.9, y: 0.9, vx: 0, vy: 0, r: 2, lilac: true },
    ];
    const { links } = networkAt(nodes, 0, 100, 100);
    expect(links).toHaveLength(1);
    expect(links[0]).toMatchObject({ from: 0, to: 1 });
    expect(links[0].strength).toBeCloseTo(1 - 10 / 37, 5);
  });

  it("rises from the plain violet, and brightens while the lilac node answers", () => {
    expect(networkStrength(0)).toBe(0);
    expect(networkStrength(LAUNCH.netFrom + LAUNCH.netFor)).toBe(1);
    expect(networkStrength(LAUNCH.rippleFrom + LAUNCH.rippleFor / 2)).toBeCloseTo(1.5, 5);
  });
});
