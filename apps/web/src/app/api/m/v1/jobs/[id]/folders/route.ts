import { createFolder } from "@/modules/jobs/files-service";
import { jobIn } from "@/modules/mobile/jobs/guard";
import { folderCreateSchema } from "@/modules/mobile/jobs/schemas";
import { mobileRoute, notFound } from "@/modules/mobile/route";

/** A new folder, at the top or inside one of this job's — a parent from elsewhere is a 404. */
export const POST = mobileRoute({
  permission: "files.create",
  body: folderCreateSchema,
  handler: async ({ ctx: base, params, body }) => {
    const { ctx, job } = await jobIn(base, String(params.id), "files.create", "files.read");
    const id = await createFolder(ctx, job.id, body.parentId, body.name);
    if (!id) throw notFound();
    return { id };
  },
});
