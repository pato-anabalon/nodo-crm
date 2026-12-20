import { z } from "zod";
import { preferenceGroupsFor } from "@/modules/notifications/preference-groups";
import { isNotificationKind } from "@/modules/notifications/preferences";
import { preferencesOf, setPreference } from "@/modules/notifications/preferences-service";
import { mobileRoute, MobileError } from "@/modules/mobile/route";

/**
 * This person's notices in this company — by email, in the bell and as a
 * push, one switch for all three — grouped by where they come from, and only
 * the groups their profile reaches. No permission: they are their own.
 */
export const GET = mobileRoute({
  handler: async ({ ctx }) => ({ groups: preferenceGroupsFor(ctx.permissions, await preferencesOf(ctx)) }),
});

const switchSchema = z.object({ kind: z.string(), enabled: z.boolean() });

/** One kind on or off, as the web's checkbox does. */
export const PUT = mobileRoute({
  body: switchSchema,
  handler: async ({ ctx, body }) => {
    if (!isNotificationKind(body.kind)) throw new MobileError(422, "invalid_kind");
    await setPreference(ctx, body.kind, body.enabled);
    return { kind: body.kind, enabled: body.enabled };
  },
});
