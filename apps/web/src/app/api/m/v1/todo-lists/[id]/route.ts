import { plainTextToHtml } from "@/lib/rich-text";
import { deleteTodoList, findTodoList, getTodoList, updateTodoList } from "@/modules/jobs/todos/service";
import { todoListSchema } from "@/modules/jobs/todos/schemas";
import { found, jobIn } from "@/modules/mobile/jobs/guard";
import { todoListUpdateSchema } from "@/modules/mobile/jobs/schemas";
import { commentView, richText, today, todoRowView } from "@/modules/mobile/jobs/views";
import { mobileRoute, validate } from "@/modules/mobile/route";

/** One list: what it is for, its to-dos, and its own conversation. */
export const GET = mobileRoute({
  permission: "todos.read",
  handler: async ({ ctx: base, params }) => {
    const row = found(await findTodoList(base, String(params.id)));
    const { ctx } = await jobIn(base, row.jobId, "todos.read");
    const list = found(await getTodoList(ctx, row.jobId, row.id));
    const day = today(ctx);
    return {
      list: {
        id: list.id,
        jobId: row.jobId,
        name: list.name,
        description: richText(list.description),
        createdAt: list.createdAt.toISOString(),
        createdBy: list.createdBy,
        open: list.open.map((todo) => todoRowView(todo, day)),
        done: list.done.map((todo) => todoRowView(todo, day)),
        comments: list.comments.map((comment) => commentView(ctx, comment)),
      },
    };
  },
});

/**
 * Renames a list or rewrites its description, on the job read from its row.
 * What isn't sent keeps its value.
 */
export const PATCH = mobileRoute({
  permission: "todos.update",
  body: todoListUpdateSchema,
  handler: async ({ ctx: base, params, body }) => {
    const list = found(await findTodoList(base, String(params.id)));
    const { ctx } = await jobIn(base, list.jobId, "todos.update", "todos.read");
    const values = validate(todoListSchema, {
      name: body.name ?? list.name,
      description: body.description === undefined ? (list.description ?? "") : plainTextToHtml(body.description),
    });
    await updateTodoList(ctx, list, values);
    return { id: list.id };
  },
});

/** The list with every to-do on it, their comments and files, and its lines on the timeline — as from the web. */
export const DELETE = mobileRoute({
  permission: "todos.delete",
  handler: async ({ ctx: base, params }) => {
    const list = found(await findTodoList(base, String(params.id)));
    const { ctx } = await jobIn(base, list.jobId, "todos.delete", "todos.read");
    await deleteTodoList(ctx, list.jobId, list.id);
  },
});
