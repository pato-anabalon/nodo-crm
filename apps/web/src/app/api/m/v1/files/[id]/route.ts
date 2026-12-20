import { deleteFile, moveFile, renameFile } from "@/modules/jobs/files-service";
import { fileIn } from "@/modules/mobile/jobs/docs";
import { fileUpdateSchema } from "@/modules/mobile/jobs/schemas";
import { mobileRoute, notFound } from "@/modules/mobile/route";

/**
 * Renames a filed file, moves it, or both — what isn't sent stays. A folder
 * that isn't this job's is a 404, as the web's "That folder isn't on this
 * job any more".
 */
export const PATCH = mobileRoute({
  permission: "files.update",
  body: fileUpdateSchema,
  handler: async ({ ctx: base, params, body }) => {
    const { ctx, file } = await fileIn(base, String(params.id), "files.update");
    if (body.folderId !== undefined && !(await moveFile(ctx, file.jobId, file.id, body.folderId))) throw notFound();
    if (body.name !== undefined) await renameFile(ctx, file.jobId, file.id, body.name);
    return { id: file.id };
  },
});

export const DELETE = mobileRoute({
  permission: "files.delete",
  handler: async ({ ctx: base, params }) => {
    const { ctx, file } = await fileIn(base, String(params.id), "files.delete");
    await deleteFile(ctx, file.jobId, file.id);
  },
});
