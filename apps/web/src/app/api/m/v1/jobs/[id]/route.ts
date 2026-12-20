import { formatQuoteNumber } from "@/lib/format";
import { getJob, updateJob } from "@/modules/jobs/service";
import { dayKey, jobFormSchema } from "@/modules/jobs/schemas";
import { found, jobIn } from "@/modules/mobile/jobs/guard";
import { jobUpdateSchema } from "@/modules/mobile/jobs/schemas";
import { permissionList } from "@/modules/mobile/jobs/views";
import { mobileRoute, validate } from "@/modules/mobile/route";

/**
 * One job, and what this person may do on it. `permissions` is the context the
 * guard settled on, so a finished job comes back with its writes taken off and
 * the app offers nothing the server would refuse.
 */
export const GET = mobileRoute({
  permission: "jobs.read",
  handler: async ({ ctx: base, params }) => {
    const { ctx, job: access } = await jobIn(base, String(params.id), "jobs.read");
    const job = found(await getJob(ctx, access.id));
    return {
      job: {
        id: job.id,
        name: job.name,
        description: job.description,
        address: job.address,
        // Where the site is, for the way there; the clock reads its circle from `/timeclock`.
        site: job.latitude !== null && job.longitude !== null ? { latitude: job.latitude, longitude: job.longitude } : null,
        status: job.status,
        closed: access.closed,
        closedAt: job.closedAt?.toISOString() ?? null,
        closedBy: job.closedBy,
        startsOn: dayKey(job.startsOn),
        endsOn: dayKey(job.endsOn),
        color: job.color,
        quote: job.quote ? { id: job.quote.id, reference: formatQuoteNumber(ctx.company.quotePrefix, job.quote.number) } : null,
        members: job.members.map((member) => ({ ...member.user, following: member.following })),
      },
      permissions: permissionList(ctx.permissions),
    };
  },
});

/**
 * The job's own fields — name, description, address, colour — behind
 * `jobs.update`, through the web's `jobFormSchema` and `updateJob`, which reads
 * the site from a changed address. What isn't sent keeps its value.
 */
export const PATCH = mobileRoute({
  permission: "jobs.update",
  body: jobUpdateSchema,
  handler: async ({ ctx: base, params, body }) => {
    const { ctx, job: access } = await jobIn(base, String(params.id), "jobs.update");
    const job = found(await getJob(ctx, access.id));
    const values = validate(jobFormSchema, {
      name: body.name ?? job.name,
      description: body.description === undefined ? (job.description ?? "") : (body.description ?? ""),
      address: body.address === undefined ? (job.address ?? "") : (body.address ?? ""),
      color: body.color === undefined ? job.color : body.color,
    });
    await updateJob(ctx, job.id, values);
    return { id: job.id };
  },
});
