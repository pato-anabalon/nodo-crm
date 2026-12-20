import { wallClock } from "@nodo/core/zoned-time";
import { can, ForbiddenError, type CompanyContext } from "@/lib/auth/session";
import type { Permission } from "@nodo/core/auth/permissions";
import { plainTextToHtml } from "@/lib/rich-text";
import { eventSchema } from "@/modules/jobs/schedule/schemas";
import { findEvent, type EventDetail } from "@/modules/jobs/schedule/service";
import { dayKey } from "@/modules/jobs/schemas";
import type { z } from "zod";
import { validate } from "../route";
import { found, jobIn } from "./guard";
import type { eventBodySchema } from "./schemas";
import { commentView, richText } from "./views";

/** The web's `eventGuard`: the job read off the event's row, and `schedule.read` on top of the act. */
export async function eventIn(base: CompanyContext, id: string, permission: Permission) {
  const event = found(await findEvent(base, id));
  const { ctx } = await jobIn(base, event.jobId, permission);
  if (!can(ctx, "schedule.read")) throw new ForbiddenError("schedule.read");
  return { ctx, event };
}

/** What the app sent, through the web's schema; `notes` is the HTML to keep when none was sent. */
export function eventValues(body: z.infer<typeof eventBodySchema>, notes: string | null = null) {
  return validate(eventSchema, {
    title: body.title,
    notes: body.notes === undefined ? (notes ?? "") : plainTextToHtml(body.notes),
    allDay: body.allDay,
    startsOn: body.startsOn,
    endsOn: body.endsOn ?? "",
    startTime: body.startTime ?? null,
    endTime: body.endTime ?? null,
    isMilestone: body.milestone,
  });
}

/** One event as the app reads it — with its times on the company's clocks too, for the edit form. */
export function eventView(ctx: CompanyContext, jobId: string, event: EventDetail) {
  const zone = ctx.company.timezone;
  return {
    id: event.id,
    jobId,
    title: event.title,
    notes: richText(event.notes),
    allDay: event.allDay,
    milestone: event.isMilestone,
    startsOn: dayKey(event.startsOn),
    endsOn: dayKey(event.endsOn),
    startsAt: event.startsAt?.toISOString() ?? null,
    endsAt: event.endsAt?.toISOString() ?? null,
    startTime: event.startsAt ? wallClock(event.startsAt, zone).time : null,
    endTime: event.endsAt ? wallClock(event.endsAt, zone).time : null,
    participants: event.participants.map((participant) => participant.user),
    createdAt: event.createdAt.toISOString(),
    createdBy: event.createdBy,
    comments: event.comments.map((comment) => commentView(ctx, comment)),
  };
}
