import { plainTextToHtml } from "@/lib/rich-text";
import { commentSchema } from "@/modules/jobs/board/schemas";
import { createEventComment } from "@/modules/jobs/schedule/service";
import { eventIn } from "@/modules/mobile/jobs/events";
import { textSchema } from "@/modules/mobile/jobs/schemas";
import { mobileRoute, MobileError, validate } from "@/modules/mobile/route";

/** A comment on an event, heard about by whoever put it there, the people on it and earlier commenters. */
export const POST = mobileRoute({
  permission: "comments.create",
  body: textSchema,
  handler: async ({ ctx: base, params, body }) => {
    const { ctx, event } = await eventIn(base, String(params.id), "comments.create");
    const values = validate(commentSchema, { body: plainTextToHtml(body.body) });
    const outcome = await createEventComment(ctx, event, values.body, body.uploads ?? []);
    if (!outcome.ok) throw new MobileError(422, outcome.reason === "empty" ? "empty" : "files_refused");
    return { id: outcome.commentId };
  },
});
