/**
 * The colour tokens both apps draw with. The names are the web's, unchanged:
 * `apps/web/src/app/tokens.css` is generated from this file, and the app reads
 * the same values as hex through `palette()` (React Native has no OKLCH).
 *
 * `light` is the value in light mode; `dark` only where dark differs — a token
 * without one keeps its light value in both. `utility` registers it with
 * Tailwind on the web (`bg-panel`, `text-muted-foreground`); the rest are read
 * as `var(--status-sent)`.
 *
 * `--primary`, `--ring`, `--sidebar-primary*`, `--brand-ink` and `--chart-1`
 * are overwritten at runtime with the active company's colours (`brandVars`),
 * so the values here are only the fallback for when no company is resolved.
 */

export type ColorToken = { light: string; dark?: string; utility?: true };

/*
 * MasterX's palette (the Figma kit the interface is drawn from): a cool grey
 * scale and a violet. The violet is Nodo's own colour — what shows where no
 * company is resolved, and for a company that never chose one.
 */
const GRAY = {
  25: "#fcfcfd",
  50: "#f9fafb",
  100: "#f3f4f6",
  200: "#e5e7eb",
  300: "#d1d5db",
  400: "#9ca3af",
  500: "#6b7280",
  600: "#4b5563",
  700: "#374151",
  800: "#1f2937",
  900: "#111827",
} as const;

export const VIOLET = {
  25: "#fbf6fe",
  50: "#f3e2fd",
  100: "#ebcffc",
  200: "#d4a1f9",
  300: "#b270ec",
  400: "#914adb",
  500: "#6418c3",
  600: "#4d11a7",
  700: "#390c8c",
  800: "#280771",
  900: "#1c045d",
} as const;

const white = "#ffffff";
const hairline = "oklch(1 0 0 / 10%)";

/*
 * Dark is the kit's own dark greys — #1f2937 and #374151, the 800 and 700 of
 * the same cool scale — so both themes lean the same blue. Lightness steps
 * chrome → panel → card → raised, the same stack as in light; the card sits
 * halfway between the 800 and the 700, so a field (the 700) still reads as
 * raised on it.
 */
const chrome = GRAY[900];
const slate = GRAY[800];
const darkCard = "#2b3544";
const raised = GRAY[700];
const chalk = GRAY[100];

export const COLORS = {
  background: { light: white, dark: chrome, utility: true },
  foreground: { light: GRAY[800], dark: chalk, utility: true },
  card: { light: white, dark: darkCard, utility: true },
  "card-foreground": { light: GRAY[800], dark: chalk, utility: true },
  popover: { light: white, dark: darkCard, utility: true },
  "popover-foreground": { light: GRAY[800], dark: chalk, utility: true },
  /* As text on the dark card the 500 reads at 2:1 and the 300 at 4.47, so
     dark lifts to the 200 and writes on it in the scale's own darkest step. */
  primary: { light: VIOLET[500], dark: VIOLET[200], utility: true },
  "primary-foreground": { light: white, dark: VIOLET[900], utility: true },
  /*
   * A step below the field beside it, so a secondary button reads as a solid
   * thing rather than as a hole in the row.
   */
  secondary: { light: GRAY[200], dark: raised, utility: true },
  "secondary-foreground": { light: GRAY[800], dark: chalk, utility: true },
  muted: { light: GRAY[100], dark: raised, utility: true },
  /* In dark the kit's 400 reads at 4.06 on a field (the 700); a step toward
     the 300 clears it everywhere, placeholders included. */
  "muted-foreground": { light: GRAY[500], dark: "#aab1bc", utility: true },
  accent: { light: GRAY[100], dark: raised, utility: true },
  "accent-foreground": { light: GRAY[800], dark: chalk, utility: true },
  /* The kit's 500 carries white at 3.8:1; the 600 clears it. In dark the 400
     reads at 4.48 as text on the card, so it is the 300, and the writing on
     it goes dark. */
  destructive: { light: "#dc2626", dark: "#fca5a5", utility: true },
  "destructive-foreground": { light: white, dark: slate, utility: true },
  /* A destructive button's fill is not that text. The 300 that reads as
     writing in dark is a pale salmon under a label; a fill keeps the 600 and
     white on it in both schemes (4.83:1), so a delete still reads as one. */
  "destructive-fill": { light: "#dc2626", dark: "#dc2626", utility: true },
  "destructive-fill-foreground": { light: white, dark: white, utility: true },
  border: { light: GRAY[200], dark: hairline, utility: true },
  /*
   * Form controls: white with a defined edge, as the kit draws them, so a
   * select on a white card is still a box. In dark the field sits above the
   * card rather than below it: on a dark surface a control reads as raised,
   * not as a hole.
   */
  field: { light: white, dark: raised, utility: true },
  input: { light: GRAY[300], dark: "oklch(1 0 0 / 15%)", utility: true },
  /*
   * The working surface behind the main pane — and only behind it. Cards, inputs
   * and menus keep `card`/`background`, so they read as sitting on top of this
   * rather than being tinted by it, helped by the cards' soft shadow. In dark, a
   * shade above the chrome and still below the cards: the same three-layer
   * stack, not an inversion of it.
   */
  panel: { light: GRAY[50], dark: slate, utility: true },
  ring: { light: VIOLET[500], dark: VIOLET[400], utility: true },
  /* The kit's semantic 500s; `chart-1` is replaced by the company's accent. */
  "chart-1": { light: VIOLET[500], dark: VIOLET[300], utility: true },
  "chart-2": { light: "#3b82f6", dark: "#60a5fa", utility: true },
  "chart-3": { light: "#22c55e", dark: "#4ade80", utility: true },
  "chart-4": { light: "#f59e0b", dark: "#fbbf24", utility: true },
  "chart-5": { light: "#ef4444", dark: "#f87171", utility: true },
  sidebar: { light: white, dark: chrome, utility: true },
  "sidebar-foreground": { light: GRAY[700], dark: GRAY[300], utility: true },
  "sidebar-primary": { light: VIOLET[500], dark: VIOLET[300], utility: true },
  "sidebar-primary-foreground": { light: white, dark: VIOLET[900], utility: true },
  "sidebar-accent": { light: GRAY[100], dark: raised, utility: true },
  "sidebar-accent-foreground": { light: GRAY[900], dark: white, utility: true },
  "sidebar-border": { light: GRAY[200], dark: hairline, utility: true },
  "sidebar-ring": { light: VIOLET[500], dark: VIOLET[400], utility: true },

  /*
   * Quote chart colours. Independent of the brand colour on purpose: "accepted"
   * can't change meaning because a company picked a different primary. They
   * pass the same checks over a dark surface as well.
   *
   * "expired" reuses the badge's own `status-expired`, fixed at its *light*
   * value (#1f2937) in both themes rather than switching to the dark
   * variant's inverted #d4d4d4 — that one reads fine as a badge fill under
   * dark text, but simulated for deuteranopia it sits only ΔE 16.7 from
   * `quote-awaiting`'s dark grey, worse than any existing pair. The fixed
   * value stays ΔE 54+ from everything in both themes, same reasoning
   * `quote-declined` already not changing between themes follows.
   */
  "quote-accepted": { light: "#04c604", dark: "#1dd826", utility: true },
  "quote-awaiting": { light: "#9b9b9b", dark: "#aaaaaa", utility: true },
  "quote-declined": { light: "#be123c", dark: "#be123c", utility: true },
  "quote-expired": { light: "#1f2937", dark: "#1f2937", utility: true },

  /*
   * Quote status badges. A separate set from the chart colours above, because
   * the encodings differ: a badge carries its own word, so it can afford green
   * and red — 1.4 ΔE apart under deuteranopia — where a chart segment, known by
   * colour alone, cannot. All five pass AA against their own text.
   *
   * Fixed values: until now "accepted" used `bg-primary`, so its colour changed
   * with whatever brand colour a company had chosen. In dark only the two
   * neutrals move: a near-black badge on a near-black row is invisible (1.2:1),
   * so "expired" inverts to a light fill with dark text, and "draft" lifts
   * enough to separate from the row it sits on.
   */
  "status-draft": { light: "#475569", dark: "#737373" },
  "status-draft-fg": { light: "#ffffff" },
  "status-sent": { light: "#1d4ed8" },
  "status-sent-fg": { light: "#ffffff" },
  "status-accepted": { light: "#15803d" },
  "status-accepted-fg": { light: "#ffffff" },
  "status-declined": { light: "#be123c" },
  "status-declined-fg": { light: "#ffffff" },
  "status-expired": { light: "#1f2937", dark: "#d4d4d4" },
  "status-expired-fg": { light: "#ffffff", dark: "#171717" },

  /*
   * The same statuses written as text rather than filled behind it.
   *
   * A separate set, not the fills reused. Those were chosen to sit under white
   * text, which is a different problem: as text on the dark surface all five
   * land between 1.1 and 3.1 against a 4.5 minimum. In light they happen to
   * work, so the values match; in dark they are chosen for the ground they sit
   * on, and range from 5.8 to 10.6.
   */
  "status-draft-text": { light: "#475569", dark: "#a3a3a3" },
  "status-sent-text": { light: "#1d4ed8", dark: "#60a5fa" },
  "status-accepted-text": { light: "#15803d", dark: "#4ade80" },
  "status-declined-text": { light: "#be123c", dark: "#fb7185" },
  "status-expired-text": { light: "#1f2937", dark: "#d4d4d4" },

  /*
   * The kit's soft badge: a tone written on its own palest fill ("Deal Won" in
   * green on green-50). The kit's own 600s fall short on those fills — its
   * "Success/600" is a lime at 3:1 — so the text is the 700, and in dark the
   * 400 (300 for blue) on a fill of 14% of it over the card. Independent of
   * the brand, like the statuses: green can't change meaning with a company.
   */
  success: { light: "#15803d", dark: "#4ade80", utility: true },
  "success-soft": { light: "#f0fdf4", dark: "#2f4d4c", utility: true },
  warning: { light: "#b45309", dark: "#fbbf24", utility: true },
  "warning-soft": { light: "#fffbeb", dark: "#484840", utility: true },
  info: { light: "#1d4ed8", dark: "#93c5fd", utility: true },
  "info-soft": { light: "#eff6ff", dark: "#3a495e", utility: true },
  danger: { light: "#b91c1c", dark: "#fca5a5", utility: true },
  "danger-soft": { light: "#fef2f2", dark: "#484552", utility: true },

  /* The brand colour as text; `brandVars` replaces it per company. */
  "brand-ink": { light: "var(--primary)" },

  /* The customer is on the page right now. Its own colour, not a chart token:
     it's an attention signal, and it shouldn't turn grey because a segment did. */
  "status-viewing": { light: "#b45309", dark: "#fbbf24" },
} satisfies Record<string, ColorToken>;

export type ColorName = keyof typeof COLORS;
export type Scheme = "light" | "dark";

export function colorValue(name: ColorName, scheme: Scheme): string {
  const token: ColorToken = COLORS[name];
  return scheme === "dark" ? (token.dark ?? token.light) : token.light;
}
