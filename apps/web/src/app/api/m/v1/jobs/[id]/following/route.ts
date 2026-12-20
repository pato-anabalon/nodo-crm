import { setFollowing } from "@/modules/jobs/service";
import { jobIn } from "@/modules/mobile/jobs/guard";
import { followingSchema } from "@/modules/mobile/jobs/schemas";
import { mobileRoute } from "@/modules/mobile/route";

/** Whether this person hears about the job: their own choice about their own notices, as on the web. */
export const PUT = mobileRoute({
  permission: "jobs.read",
  body: followingSchema,
  handler: async ({ ctx: base, params, body }) => {
    const { ctx, job } = await jobIn(base, String(params.id), "jobs.read");
    await setFollowing(ctx, job.id, body.following);
    return { following: body.following };
  },
});
