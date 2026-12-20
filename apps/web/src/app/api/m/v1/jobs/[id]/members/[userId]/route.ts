import { removeJobMember } from "@/modules/jobs/service";
import { jobIn } from "@/modules/mobile/jobs/guard";
import { mobileRoute } from "@/modules/mobile/route";

/** Somebody taken off the job; what they wrote stays. */
export const DELETE = mobileRoute({
  permission: "jobs.members",
  handler: async ({ ctx: base, params }) => {
    const { ctx, job } = await jobIn(base, String(params.id), "jobs.members");
    await removeJobMember(ctx, job.id, String(params.userId));
  },
});
