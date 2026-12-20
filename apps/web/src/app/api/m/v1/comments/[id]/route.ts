import { canTouch } from "@nodo/core/jobs/rules";
import type { Permission } from "@nodo/core/auth/permissions";
import { can, ForbiddenError, type CompanyContext } from "@/lib/auth/session";
import { plainTextToHtml } from "@/lib/rich-text";
import { commentSchema } from "@/modules/jobs/board/schemas";
import { deleteComment, findComment, updateComment } from "@/modules/jobs/comments/service";
import { commentSubject, subjectReadPermission } from "@/modules/jobs/comments/subject";
import { found, jobIn } from "@/modules/mobile/jobs/guard";
import { commentUpdateSchema } from "@/modules/mobile/jobs/schemas";
import { mobileRoute, MobileError, notFound, validate } from "@/modules/mobile/route";

/**
 * A comment wherever it is — a post, a to-do, a list, an event — edited or
 * deleted as the web's `commentGuard` allows: the job, the author and what it
 * is on are read off the row, the thing's own read permission is asked too,
 * and somebody else's comment needs `jobs.moderate`.
 */
async function commentIn(base: CompanyContext, id: string, permission: "comments.update" | "comments.delete") {
  const comment = found(await findComment(base, id));
  const subject = commentSubject(comment);
  if (!subject) throw notFound();
  const { ctx } = await jobIn(base, comment.jobId, permission);
  const read: Permission = subjectReadPermission(subject);
  if (!can(ctx, read)) throw new ForbiddenError(read);
  if (!canTouch(ctx.user.id, ctx.permissions, permission, comment.authorId)) throw new ForbiddenError("jobs.moderate");
  return { ctx, comment };
}

/** The text arrives plain and replaces the comment's; files are added and taken off by id. */
export const PATCH = mobileRoute({
  permission: "comments.update",
  body: commentUpdateSchema,
  handler: async ({ ctx: base, params, body }) => {
    const { ctx, comment } = await commentIn(base, String(params.id), "comments.update");
    const values = validate(commentSchema, { body: plainTextToHtml(body.body) });
    const outcome = await updateComment(ctx, comment, values.body, body.uploads ?? [], body.removeFileIds ?? []);
    if (!outcome.ok) throw new MobileError(422, outcome.reason === "empty" ? "empty" : "files_refused");
    return { id: comment.id };
  },
});

export const DELETE = mobileRoute({
  permission: "comments.delete",
  handler: async ({ ctx: base, params }) => {
    const { ctx, comment } = await commentIn(base, String(params.id), "comments.delete");
    await deleteComment(ctx, comment.jobId, comment.id);
  },
});
