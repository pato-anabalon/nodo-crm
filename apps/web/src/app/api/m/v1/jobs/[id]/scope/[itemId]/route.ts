import { deleteScopeItem, updateScopeItem } from "@/modules/jobs/scope-edits";
import { scopeItemSchema } from "@/modules/jobs/scope-schema";
import { jobScope } from "@/modules/jobs/service";
import { jobIn } from "@/modules/mobile/jobs/guard";
import { scopeLineSchema } from "@/modules/mobile/jobs/schemas";
import { mobileRoute, notFound, validate } from "@/modules/mobile/route";

/**
 * A line changed. It is looked for on the job in the address, which the guard
 * checked; one that isn't there is a 404 — the web's "That line isn't on this
 * job any more". Saving it unchanged writes nothing, as on the web.
 */
export const PATCH = mobileRoute({
  permission: "scope.update",
  body: scopeLineSchema,
  handler: async ({ ctx: base, params, body }) => {
    const { ctx, job } = await jobIn(base, String(params.id), "scope.update", "scope.read");
    const line = (await jobScope(ctx, job.id)).find((item) => item.id === String(params.itemId));
    if (!line) throw notFound();
    const values = validate(scopeItemSchema, { title: body.title, body: body.body ?? line.body ?? "" });
    await updateScopeItem(ctx, job.id, line.id, values);
    return { id: line.id };
  },
});

/** The line comes off the scope; its history keeps what it said. */
export const DELETE = mobileRoute({
  permission: "scope.update",
  handler: async ({ ctx: base, params }) => {
    const { ctx, job } = await jobIn(base, String(params.id), "scope.update", "scope.read");
    if (!(await deleteScopeItem(ctx, job.id, String(params.itemId)))) throw notFound();
  },
});
