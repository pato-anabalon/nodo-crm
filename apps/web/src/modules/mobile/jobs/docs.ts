import { canTouch } from "@nodo/core/jobs/rules";
import { ForbiddenError, type CompanyContext } from "@/lib/auth/session";
import { findFile, findFolder } from "@/modules/jobs/files-service";
import { found, jobIn } from "./guard";

/**
 * The web's `folderGuard` and `fileGuard` for the app: the job read off the
 * row, `files.read` as well as the act, and somebody else's folder or file
 * only with `jobs.moderate`. A file reached here is one filed in Docs —
 * an attachment on a to-do or a post is that thing's, not Docs'.
 */
export async function folderIn(base: CompanyContext, id: string, permission: "files.update" | "files.delete") {
  const folder = found(await findFolder(base, id));
  const { ctx } = await jobIn(base, folder.jobId, permission, "files.read");
  if (!canTouch(ctx.user.id, ctx.permissions, permission, folder.createdById)) throw new ForbiddenError("jobs.moderate");
  return { ctx, folder };
}

export async function fileIn(base: CompanyContext, id: string, permission: "files.update" | "files.delete") {
  const file = found(await findFile(base, id));
  const { ctx } = await jobIn(base, file.jobId, permission, "files.read");
  if (!canTouch(ctx.user.id, ctx.permissions, permission, file.uploadedById)) throw new ForbiddenError("jobs.moderate");
  return { ctx, file };
}
