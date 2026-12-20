import { addJobMembers, memberCandidates } from "@/modules/jobs/service";
import { jobIn } from "@/modules/mobile/jobs/guard";
import { membersBodySchema } from "@/modules/mobile/jobs/schemas";
import { mobileRoute } from "@/modules/mobile/route";

/** Who in the company could be put on the job: active, and not on it yet — with their trades, to tell them apart. */
export const GET = mobileRoute({
  permission: "jobs.members",
  handler: async ({ ctx: base, params }) => {
    const { ctx, job } = await jobIn(base, String(params.id), "jobs.members");
    const people = await memberCandidates(ctx, job.id);
    return {
      people: people.map((person) => ({ id: person.id, name: person.name, email: person.email, image: person.image, trades: person.trades })),
    };
  },
});

/** People put on the job — only active members of the company count — and told about it, as from the web. */
export const POST = mobileRoute({
  permission: "jobs.members",
  body: membersBodySchema,
  handler: async ({ ctx: base, params, body }) => {
    const { ctx, job } = await jobIn(base, String(params.id), "jobs.members");
    return { added: await addJobMembers(ctx, job.id, body.userIds) };
  },
});
