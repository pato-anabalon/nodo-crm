import { MARK, MARK_LENGTH, MARK_PATH, markSvg } from "../mark";

describe("the mark", () => {
  it("writes the N through its four nodes, in the order it is drawn", () => {
    expect(MARK_PATH).toBe("M32 70 L32 30 L68 70 L68 30");
    expect(MARK_LENGTH).toBeCloseTo(40 + Math.hypot(36, 40) + 40, 5);
  });

  it("paints the joining node in the accent and the rest in the ink", () => {
    const svg = markSvg({ size: 64, ink: "#111111", accent: "#222222" });
    expect(svg.match(/fill="#111111"/g)).toHaveLength(3);
    expect(svg.match(/fill="#222222"/g)).toHaveLength(1);
  });

  it("lays a ground only when given one, rounded only when asked", () => {
    expect(markSvg({ size: 64 })).not.toContain("<rect");
    expect(markSvg({ size: 64, ground: MARK.violet })).toContain('rx="0"');
    expect(markSvg({ size: 64, ground: MARK.violet, rounded: true })).toContain(`rx="${MARK.tileRadius}"`);
  });

  it("draws smaller about the centre to sit inside Android's safe zone", () => {
    expect(markSvg({ size: 64, scale: 0.5 })).toContain("translate(50 50) scale(0.5) translate(-50 -50)");
  });
});
