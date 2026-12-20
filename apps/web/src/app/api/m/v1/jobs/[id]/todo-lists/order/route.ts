import { reorderTodoLists } from "@/modules/jobs/todos/service";
import { jobIn } from "@/modules/mobile/jobs/guard";
import { orderBodySchema } from "@/modules/mobile/jobs/schemas";
import { mobileRoute, MobileError } from "@/modules/mobile/route";

/** The job's lists in a new order: all of them, each once, or a stale screen. */
export const PUT = mobileRoute({
  permission: "todos.update",
  body: orderBodySchema,
  handler: async ({ ctx: base, params, body }) => {
    const { ctx, job } = await jobIn(base, String(params.id), "todos.update", "todos.read");
    if (!(await reorderTodoLists(ctx, job.id, body.ids))) throw new MobileError(409, "order_stale");
  },
});
