/** @jest-environment node */
const mobileSessionFrom = jest.fn();
const buildCompanyContext = jest.fn();
const jobContextFor = jest.fn();
const findTodoList = jest.fn();
const findTodo = jest.fn();
const reorderTodos = jest.fn();
const reorderTodoLists = jest.fn();
const deleteTodo = jest.fn();
const deleteTodoList = jest.fn();
const findComment = jest.fn();
const updateComment = jest.fn();
const deleteComment = jest.fn();

jest.mock("@/modules/mobile/session", () => ({ mobileSessionFrom: (...args: unknown[]) => mobileSessionFrom(...args) }));
jest.mock("@/lib/auth/session", () => {
  class ForbiddenError extends Error {
    constructor(public readonly permission: string) {
      super(`Missing permission ${permission}`);
    }
  }
  return {
    ForbiddenError,
    buildCompanyContext: (...args: unknown[]) => buildCompanyContext(...args),
    can: (ctx: { permissions: Set<string> }, permission: string) => ctx.permissions.has(permission),
  };
});
jest.mock("@/modules/jobs/access", () => ({ jobContextFor: (...args: unknown[]) => jobContextFor(...args) }));
jest.mock("@/modules/jobs/todos/service", () => ({
  findTodoList: (...args: unknown[]) => findTodoList(...args),
  findTodo: (...args: unknown[]) => findTodo(...args),
  reorderTodos: (...args: unknown[]) => reorderTodos(...args),
  reorderTodoLists: (...args: unknown[]) => reorderTodoLists(...args),
  deleteTodo: (...args: unknown[]) => deleteTodo(...args),
  deleteTodoList: (...args: unknown[]) => deleteTodoList(...args),
}));
jest.mock("@/modules/jobs/comments/service", () => ({
  findComment: (...args: unknown[]) => findComment(...args),
  updateComment: (...args: unknown[]) => updateComment(...args),
  deleteComment: (...args: unknown[]) => deleteComment(...args),
}));

import { PATCH as patchComment, DELETE as deleteCommentRoute } from "@/app/api/m/v1/comments/[id]/route";
import { PUT as orderLists } from "@/app/api/m/v1/jobs/[id]/todo-lists/order/route";
import { PUT as orderTodos } from "@/app/api/m/v1/todo-lists/[id]/order/route";
import { DELETE as deleteListRoute } from "@/app/api/m/v1/todo-lists/[id]/route";
import { DELETE as deleteTodoRoute } from "@/app/api/m/v1/todos/[id]/route";

/**
 * What the app can now do to to-dos and comments that it could only read:
 * reorder, delete, and edit a comment — each on the job read off the row, and
 * somebody else's comment only with `jobs.moderate`.
 */

const ctx = (permissions: string[]) => ({ user: { id: "u1" }, company: { id: "c1" }, permissions: new Set(permissions) });
const headers = { "content-type": "application/json", "x-nodo-company": "acme" };
const call = (handler: (req: Request, ctx: { params: Promise<{ id: string }> }) => Promise<Response>, method: string, body?: unknown) =>
  handler(new Request("http://localhost/api/m/v1/x", { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), {
    params: Promise.resolve({ id: "x1" }),
  });

const comment = { id: "x1", jobId: "job-from-row", postId: null, post: null, todoId: "t1", todoListId: null, eventId: null, authorId: "u2" };

beforeEach(() => {
  jest.resetAllMocks();
  mobileSessionFrom.mockResolvedValue({ id: "s1", userId: "u1" });
  buildCompanyContext.mockResolvedValue(
    ctx(["jobs.read", "todos.read", "todos.update", "todos.delete", "comments.update", "comments.delete"]),
  );
  jobContextFor.mockImplementation(async (base, jobId) => ({ ctx: base, job: { id: jobId, name: "Job", closed: false } }));
  findTodoList.mockResolvedValue({ id: "x1", jobId: "job-from-row", name: "Prep", description: null, createdById: null });
  findTodo.mockResolvedValue({ id: "x1", jobId: "job-from-row", listId: "l1" });
  findComment.mockResolvedValue({ ...comment, authorId: "u1" });
  updateComment.mockResolvedValue({ ok: true, commentId: "x1" });
});

it("reorders a list's to-dos, and calls a stale order a conflict", async () => {
  reorderTodos.mockResolvedValueOnce(true);
  expect((await call(orderTodos, "PUT", { ids: ["b", "a"] })).status).toBe(200);
  expect(reorderTodos).toHaveBeenCalledWith(expect.anything(), "x1", ["b", "a"]);
  expect(jobContextFor).toHaveBeenCalledWith(expect.anything(), "job-from-row", "todos.update");

  reorderTodos.mockResolvedValueOnce(false);
  const stale = await call(orderTodos, "PUT", { ids: ["a"] });
  expect(stale.status).toBe(409);
  expect(await stale.json()).toEqual({ error: "order_stale" });
});

it("reorders the job's lists on the job named in the address", async () => {
  reorderTodoLists.mockResolvedValueOnce(true);
  expect((await call(orderLists, "PUT", { ids: ["l2", "l1"] })).status).toBe(200);
  expect(reorderTodoLists).toHaveBeenCalledWith(expect.anything(), "x1", ["l2", "l1"]);
});

it("deletes a list and a to-do on the job read off their rows", async () => {
  expect((await call(deleteListRoute, "DELETE")).status).toBeLessThan(300);
  expect(deleteTodoList).toHaveBeenCalledWith(expect.anything(), "job-from-row", "x1");
  expect((await call(deleteTodoRoute, "DELETE")).status).toBeLessThan(300);
  expect(deleteTodo).toHaveBeenCalledWith(expect.anything(), "job-from-row", "x1");
  expect(jobContextFor).toHaveBeenCalledWith(expect.anything(), "job-from-row", "todos.delete");
});

it("refuses to delete without todos.delete", async () => {
  buildCompanyContext.mockResolvedValue(ctx(["jobs.read", "todos.read"]));
  expect((await call(deleteTodoRoute, "DELETE")).status).toBe(403);
  expect(deleteTodo).not.toHaveBeenCalled();
});

it("edits one's own comment, its text turned into HTML", async () => {
  expect((await call(patchComment, "PATCH", { body: "Fixed", removeFileIds: ["f1"] })).status).toBe(200);
  expect(updateComment).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ id: "x1" }), "<p>Fixed</p>", [], ["f1"]);
});

it("needs jobs.moderate for somebody else's comment", async () => {
  findComment.mockResolvedValue(comment);
  const refused = await call(deleteCommentRoute, "DELETE");
  expect(refused.status).toBe(403);
  expect(await refused.json()).toEqual({ error: "forbidden", permission: "jobs.moderate" });
  expect(deleteComment).not.toHaveBeenCalled();

  buildCompanyContext.mockResolvedValue(ctx(["jobs.read", "todos.read", "comments.delete", "jobs.moderate"]));
  expect((await call(deleteCommentRoute, "DELETE")).status).toBeLessThan(300);
  expect(deleteComment).toHaveBeenCalledWith(expect.anything(), "job-from-row", "x1");
});

it("doesn't reach a comment through it without reading what it is on", async () => {
  buildCompanyContext.mockResolvedValue(ctx(["jobs.read", "comments.delete"]));
  const refused = await call(deleteCommentRoute, "DELETE");
  expect(refused.status).toBe(403);
  expect(await refused.json()).toEqual({ error: "forbidden", permission: "todos.read" });
});
