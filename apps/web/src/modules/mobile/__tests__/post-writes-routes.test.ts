/** @jest-environment node */
const mobileSessionFrom = jest.fn();
const buildCompanyContext = jest.fn();
const jobContextFor = jest.fn();
const findPost = jest.fn();
const getPost = jest.fn();
const createPost = jest.fn();
const updatePost = jest.fn();
const deletePost = jest.fn();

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
jest.mock("@/modules/jobs/board/service", () => ({
  findPost: (...args: unknown[]) => findPost(...args),
  getPost: (...args: unknown[]) => getPost(...args),
  createPost: (...args: unknown[]) => createPost(...args),
  updatePost: (...args: unknown[]) => updatePost(...args),
  deletePost: (...args: unknown[]) => deletePost(...args),
}));

import { POST } from "@/app/api/m/v1/jobs/[id]/posts/route";
import { DELETE, PATCH } from "@/app/api/m/v1/posts/[id]/route";

/**
 * Writing posts from the app: the board named in the address on a new one,
 * the board read off the row on one that exists — each held to that board's
 * own permissions — and the body sanitised with the board's profile.
 */

const ctx = (permissions: string[]) => ({ user: { id: "u1" }, company: { id: "c1" }, permissions: new Set(permissions) });
const headers = { "content-type": "application/json", "x-nodo-company": "acme" };
const route = { params: Promise.resolve({ id: "x1" }) };
const call = (handler: typeof PATCH, url: string, method: string, body?: unknown) =>
  handler(new Request(`http://localhost/api/m/v1/${url}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), route);

const stored = { id: "x1", jobId: "job-from-row", board: "TEAM", authorId: "u1", title: "Week 3", publishedAt: new Date("2026-11-01T00:00:00Z") };
const detail = { ...stored, body: "<table><tbody><tr><td>Kept</td></tr></tbody></table>", category: { id: "cat1" } };

beforeEach(() => {
  jest.resetAllMocks();
  mobileSessionFrom.mockResolvedValue({ id: "s1", userId: "u1" });
  buildCompanyContext.mockResolvedValue(
    ctx(["jobs.read", "messages.read", "messages.create", "messages.update", "messages.delete", "confidential.read", "confidential.create"]),
  );
  jobContextFor.mockImplementation(async (base, jobId) => ({ ctx: base, job: { id: jobId, name: "Job", closed: false } }));
  findPost.mockResolvedValue(stored);
  getPost.mockResolvedValue(detail);
  createPost.mockResolvedValue({ ok: true, postId: "p2" });
  updatePost.mockResolvedValue({ ok: true, postId: "x1" });
});

it("posts on the board in the address, the body sanitised", async () => {
  const response = await call(POST, "jobs/x1/posts?board=confidential", "POST", {
    title: " Contract ",
    body: '<p>Signed <script>x()</script><span style="color: #c92a2a">today</span></p>',
    notify: "nobody",
  });
  expect(await response.json()).toEqual({ id: "p2" });
  expect(createPost).toHaveBeenCalledWith(
    expect.anything(),
    "x1",
    "CONFIDENTIAL",
    { title: "Contract", body: '<p>Signed <span style="color:#c92a2a">today</span></p>', categoryId: null },
    { publish: true, uploads: [], notify: "nobody", notifyUserIds: [] },
  );
  expect(jobContextFor).toHaveBeenCalledWith(expect.anything(), "x1", "confidential.create");
});

it("keeps a draft back when asked", async () => {
  await call(POST, "jobs/x1/posts", "POST", { title: "Half", body: "", publish: false });
  expect(createPost).toHaveBeenCalledWith(expect.anything(), "x1", "TEAM", expect.anything(), expect.objectContaining({ publish: false }));
});

it("keeps the body and the category an edit doesn't send", async () => {
  expect((await call(PATCH, "posts/x1", "PATCH", { title: "Week 3, again" })).status).toBe(200);
  expect(updatePost).toHaveBeenCalledWith(
    expect.anything(),
    stored,
    { title: "Week 3, again", body: detail.body, categoryId: "cat1" },
    expect.objectContaining({ removeFileIds: [] }),
  );
});

it("holds an edit to the board read off the row, and somebody else's post to jobs.moderate", async () => {
  findPost.mockResolvedValue({ ...stored, board: "CONFIDENTIAL" });
  const refused = await call(PATCH, "posts/x1", "PATCH", { title: "X" });
  expect(jobContextFor).toHaveBeenCalledWith(expect.anything(), "job-from-row", "confidential.update");
  expect(refused.status).not.toBe(200);

  findPost.mockResolvedValue({ ...stored, authorId: "u2" });
  const other = await call(DELETE, "posts/x1", "DELETE");
  expect(await other.json()).toEqual({ error: "forbidden", permission: "jobs.moderate" });
  expect(deletePost).not.toHaveBeenCalled();

  findPost.mockResolvedValue(stored);
  expect((await call(DELETE, "posts/x1", "DELETE")).status).toBeLessThan(300);
  expect(deletePost).toHaveBeenCalledWith(expect.anything(), "job-from-row", "x1");
});
