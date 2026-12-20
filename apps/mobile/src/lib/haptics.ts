import * as Haptics from "expo-haptics";

/**
 * What the phone says in the hand, in a few words used the same way
 * everywhere, so a buzz means one thing:
 *
 * - `tap` — something small changed: a to-do reopened, a message sent, a
 *   draft kept, something deleted once it was asked.
 * - `select` — one option of several chosen: a tab, a day, a sheet's row,
 *   a row passing into a new place while dragged.
 * - `lift` — a row picked up to be dragged.
 * - `success` — something that counts went through: a punch, a to-do done,
 *   a post out, a form saved, files filed.
 * - `warning` — about to destroy something: the question before a delete.
 * - `error` — the server said no, or there was no signal to ask it.
 *
 * Fire and forget: a phone without the motor, or with it switched off in its
 * own settings, simply says nothing.
 */
export type Haptic = "tap" | "select" | "lift" | "success" | "warning" | "error";

export function haptic(kind: Haptic): void {
  const done = (() => {
    switch (kind) {
      case "tap":
        return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      case "lift":
        return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      case "select":
        return Haptics.selectionAsync();
      case "success":
        return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      case "warning":
        return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      case "error":
        return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  })();
  done.catch(() => {});
}

/**
 * A write says how it feels when the server takes it (`meta: { haptic }`);
 * the query client plays it, and plays `error` for any refusal, so no screen
 * has to remember either.
 */
declare module "@tanstack/react-query" {
  interface Register {
    mutationMeta: { haptic?: Extract<Haptic, "tap" | "success">; quiet?: boolean };
  }
}
