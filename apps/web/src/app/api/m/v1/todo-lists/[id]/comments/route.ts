import { plainTextToHtml } from "@/lib/rich-text";
import { commentSchema } from "@/modules/jobs/board/schemas";
import { createListComment, findTodoList } from "@/modules/jobs/todos/service";
import { found, jobIn } from "@/modules/mobile/jobs/guard";
import { textSchema } from "@/modules/mobile/jobs/schemas";
import { mobileRoute, MobileError, validate } from "@/modules/mobile/route";

/** A comment on a list as a whole — the plan rather than one step of it — as from the web. */
export const POST = mobileRoute({
  permission: "comments.create",
  body: textSchema,
  handler: async ({ ctx: base, params, body }) => {
    const list = found(await findTodoList(base, String(params.id)));
    const { ctx } = await jobIn(base, list.jobId, "comments.create", "todos.read");

    const values = validate(commentSchema, { body: plainTextToHtml(body.body) });
    const outcome = await createListComment(ctx, list, values.body, body.uploads ?? []);
    if (!outcome.ok) throw new MobileError(422, outcome.reason === "empty" ? "empty" : "files_refused");
    return { id: outcome.commentId };
  },
});
