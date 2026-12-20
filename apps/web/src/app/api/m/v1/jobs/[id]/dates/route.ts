import { setJobDates } from "@/modules/jobs/service";
import { jobDatesSchema } from "@/modules/jobs/schemas";
import { jobIn } from "@/modules/mobile/jobs/guard";
import { jobDatesBodySchema } from "@/modules/mobile/jobs/schemas";
import { mobileRoute, validate } from "@/modules/mobile/route";

/** The job's plan, behind its own `jobs.dates` as on the web: a day each end, or none. */
export const PUT = mobileRoute({
  permission: "jobs.dates",
  body: jobDatesBodySchema,
  handler: async ({ ctx: base, params, body }) => {
    const { ctx, job } = await jobIn(base, String(params.id), "jobs.dates");
    await setJobDates(ctx, job.id, validate(jobDatesSchema, body));
    return { id: job.id };
  },
});
