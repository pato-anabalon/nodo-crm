import { findTodoList, reorderTodos } from "@/modules/jobs/todos/service";
import { found, jobIn } from "@/modules/mobile/jobs/guard";
import { orderBodySchema } from "@/modules/mobile/jobs/schemas";
import { mobileRoute, MobileError } from "@/modules/mobile/route";

/**
 * The list's open to-dos in a new order, behind `todos.update` as on the web.
 * Every open id, each once, or nothing: anything else is a stale screen.
 */
export const PUT = mobileRoute({
  permission: "todos.update",
  body: orderBodySchema,
  handler: async ({ ctx: base, params, body }) => {
    const list = found(await findTodoList(base, String(params.id)));
    const { ctx } = await jobIn(base, list.jobId, "todos.update", "todos.read");
    if (!(await reorderTodos(ctx, list.id, body.ids))) throw new MobileError(409, "order_stale");
  },
});
