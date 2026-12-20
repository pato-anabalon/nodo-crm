import { jobStatusSchema } from "@/modules/jobs/schemas";
import { setJobStatus } from "@/modules/jobs/service";
import { jobIn } from "@/modules/mobile/jobs/guard";
import { jobStatusBodySchema } from "@/modules/mobile/jobs/schemas";
import { mobileRoute, MobileError } from "@/modules/mobile/route";

/**
 * In progress, on hold or archived, behind `jobs.update`. Completed isn't one
 * of them: finishing locks the job and is `POST …/finish`, behind its own
 * permission.
 */
export const PUT = mobileRoute({
  permission: "jobs.update",
  body: jobStatusBodySchema,
  handler: async ({ ctx: base, params, body }) => {
    const { ctx, job } = await jobIn(base, String(params.id), "jobs.update");
    const status = jobStatusSchema.safeParse(body.status);
    if (!status.success) throw new MobileError(422, "invalid_status");
    await setJobStatus(ctx, job.id, status.data);
    return { id: job.id };
  },
});
