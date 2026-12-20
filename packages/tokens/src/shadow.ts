/**
 * Elevation, as MasterX draws it: cards lift off the panel on a wide, faint
 * shadow rather than sitting inside a border, and a filled button casts one
 * in its own colour.
 *
 * Written as CSS `box-shadow` strings, which React Native also takes
 * (`boxShadow`, new architecture), so both apps read the same value. A tinted
 * shadow is mixed from a colour at use, because the colour that matters is
 * the company's, known only at runtime.
 */

export type Shadow = { x: number; y: number; blur: number; spread?: number; alpha: number };

export const SHADOWS = {
  /** A card on the panel. */
  card: { x: 2, y: 4, blur: 24, alpha: 0.05 },
  /** What floats over the page: a menu, a popover, a dialog. */
  raised: { x: 0, y: 10, blur: 18, alpha: 0.08 },
} satisfies Record<string, Shadow>;

/** A filled button's own glow, in its own colour. */
export const TINTED_SHADOW: Shadow = { x: 0, y: 8, blur: 16, alpha: 0.24 };

export type ShadowName = keyof typeof SHADOWS;

/**
 * A hex colour (the app's, a company's) gets the alpha appended, which React
 * Native reads; anything else — the web's `var(--primary)` — is mixed in CSS,
 * which only a browser reads.
 */
export function boxShadow(shadow: Shadow, color = "#000000"): string {
  const tint = /^#[0-9a-f]{6}$/i.test(color)
    ? `${color}${Math.round(shadow.alpha * 255).toString(16).padStart(2, "0")}`
    : `color-mix(in oklab, ${color} ${Math.round(shadow.alpha * 100)}%, transparent)`;
  return `${shadow.x}px ${shadow.y}px ${shadow.blur}px ${shadow.spread ?? 0}px ${tint}`;
}
