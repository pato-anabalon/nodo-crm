import { finishJob } from "@/modules/jobs/service";
import { jobIn } from "@/modules/mobile/jobs/guard";
import { mobileRoute } from "@/modules/mobile/route";

/** Finishing locks the job, behind its own `jobs.finish`. A job already finished stays as it is. */
export const POST = mobileRoute({
  permission: "jobs.finish",
  handler: async ({ ctx: base, params }) => {
    const { ctx, job } = await jobIn(base, String(params.id), "jobs.finish");
    await finishJob(ctx, job.id);
    return { id: job.id };
  },
});
