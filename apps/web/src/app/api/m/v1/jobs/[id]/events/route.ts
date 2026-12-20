import { can, ForbiddenError } from "@/lib/auth/session";
import { createEvent } from "@/modules/jobs/schedule/service";
import { eventValues } from "@/modules/mobile/jobs/events";
import { jobIn } from "@/modules/mobile/jobs/guard";
import { eventBodySchema } from "@/modules/mobile/jobs/schemas";
import { mobileRoute } from "@/modules/mobile/route";

/** A new event on the job, its people told as from the web. */
export const POST = mobileRoute({
  permission: "schedule.create",
  body: eventBodySchema,
  handler: async ({ ctx: base, params, body }) => {
    const { ctx, job } = await jobIn(base, String(params.id), "schedule.create");
    if (!can(ctx, "schedule.read")) throw new ForbiddenError("schedule.read");
    return { id: await createEvent(ctx, job.id, eventValues(body), body.participantIds ?? []) };
  },
});
