import { BOARDS, type JobBoard } from "@nodo/core/jobs/boards";
import { canTouch } from "@nodo/core/jobs/rules";
import { can, ForbiddenError, type CompanyContext } from "@/lib/auth/session";
import { findPost } from "@/modules/jobs/board/service";
import { found, jobIn } from "./guard";

/** `?board=confidential` is the confidential board; anything else is the Message Board. */
export function boardFrom(request: Request): JobBoard {
  return new URL(request.url).searchParams.get("board") === "confidential" ? "CONFIDENTIAL" : "TEAM";
}

/**
 * The web's `postGuard`: the post as this person may see it (somebody else's
 * draft doesn't exist for them), its job and its board read off the row, that
 * board's permission for the act and for reading, and own-or-moderator.
 */
export async function postIn(base: CompanyContext, id: string, verb: "update" | "delete") {
  const post = found(await findPost(base, id));
  const rules = BOARDS[post.board];
  const { ctx } = await jobIn(base, post.jobId, rules[verb]);
  if (!can(ctx, rules.read)) throw new ForbiddenError(rules.read);
  if (!canTouch(ctx.user.id, ctx.permissions, rules[verb], post.authorId)) throw new ForbiddenError("jobs.moderate");
  return { ctx, post };
}
