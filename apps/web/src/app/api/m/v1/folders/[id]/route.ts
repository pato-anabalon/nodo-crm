import { deleteFolder, renameFolder } from "@/modules/jobs/files-service";
import { folderIn } from "@/modules/mobile/jobs/docs";
import { folderUpdateSchema } from "@/modules/mobile/jobs/schemas";
import { mobileRoute } from "@/modules/mobile/route";

export const PATCH = mobileRoute({
  permission: "files.update",
  body: folderUpdateSchema,
  handler: async ({ ctx: base, params, body }) => {
    const { ctx, folder } = await folderIn(base, String(params.id), "files.update");
    await renameFolder(ctx, folder.jobId, folder.id, body.name);
    return { id: folder.id };
  },
});

/** The folder and everything in it, folders inside included, for everyone. */
export const DELETE = mobileRoute({
  permission: "files.delete",
  handler: async ({ ctx: base, params }) => {
    const { ctx, folder } = await folderIn(base, String(params.id), "files.delete");
    await deleteFolder(ctx, folder.jobId, folder.id);
  },
});
