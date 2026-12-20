import { reopenJob } from "@/modules/jobs/service";
import { jobIn } from "@/modules/mobile/jobs/guard";
import { mobileRoute } from "@/modules/mobile/route";

/** Back to in progress, behind `jobs.reopen` — the one write a finished job still takes. */
export const POST = mobileRoute({
  permission: "jobs.reopen",
  handler: async ({ ctx: base, params }) => {
    const { ctx, job } = await jobIn(base, String(params.id), "jobs.reopen");
    await reopenJob(ctx, job.id);
    return { id: job.id };
  },
});
