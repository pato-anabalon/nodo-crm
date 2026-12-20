import { SHADOWS, boxShadow } from "@nodo/tokens/shadow";

/**
 * The kit's card shadow, as React Native's own `boxShadow` (new architecture,
 * both platforms): a wide, faint lift off the panel. NativeWind can't carry
 * it — it reads only the colour and blur of a `box-shadow` — so a card takes
 * it as a style beside its classes. The same value the web's `shadow-card` is.
 */
export const cardShadow = { boxShadow: boxShadow(SHADOWS.card) };

/** What floats over the screen — a menu, a list of suggestions — as the web's `shadow-raised`. */
export const raisedShadow = { boxShadow: boxShadow(SHADOWS.raised) };

/**
 * A chosen option in the company's colour, as the web draws it
 * (`border-primary/40 bg-primary/10`): a wash, not a fill, with the label in
 * `text-brand-ink`. NativeWind can't put an opacity on a colour that is a
 * variable, so the alpha is written onto the hex here — only a plain hex,
 * anything else would reach React Native as CSS it can't read.
 */
export function brandWash(primary: string) {
  if (!/^#[0-9a-f]{6}$/i.test(primary)) return undefined;
  return { backgroundColor: `${primary}1a`, borderColor: `${primary}66` };
}
