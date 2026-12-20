import { deleteEvent, getEvent, updateEvent } from "@/modules/jobs/schedule/service";
import { eventIn, eventValues, eventView } from "@/modules/mobile/jobs/events";
import { found } from "@/modules/mobile/jobs/guard";
import { eventBodySchema } from "@/modules/mobile/jobs/schemas";
import { mobileRoute } from "@/modules/mobile/route";

/** One event: when, who, its notes and its conversation. */
export const GET = mobileRoute({
  permission: "schedule.read",
  handler: async ({ ctx: base, params }) => {
    const { ctx, event } = await eventIn(base, String(params.id), "schedule.read");
    const detail = found(await getEvent(ctx, event.jobId, event.id));
    return { event: eventView(ctx, event.jobId, detail) };
  },
});

/**
 * The event as the form has it now — the web's update replaces every field,
 * so this does too, but notes and people left out keep what they were: notes
 * formatted on the web aren't flattened by fixing a time from the phone.
 */
export const PATCH = mobileRoute({
  permission: "schedule.update",
  body: eventBodySchema,
  handler: async ({ ctx: base, params, body }) => {
    const { ctx, event } = await eventIn(base, String(params.id), "schedule.update");
    const current = found(await getEvent(ctx, event.jobId, event.id));
    const people = body.participantIds ?? current.participants.map((participant) => participant.user.id);
    await updateEvent(ctx, event, eventValues(body, current.notes), people);
    return { id: event.id };
  },
});

/** The event with its comments and their files, and its lines on the timeline. */
export const DELETE = mobileRoute({
  permission: "schedule.delete",
  handler: async ({ ctx: base, params }) => {
    const { ctx, event } = await eventIn(base, String(params.id), "schedule.delete");
    await deleteEvent(ctx, event.jobId, event.id);
  },
});
