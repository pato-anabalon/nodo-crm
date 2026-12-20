/** @jest-environment node */
const mobileSessionFrom = jest.fn();
const buildCompanyContext = jest.fn();
const jobContextFor = jest.fn();
const jobScope = jest.fn();
const scopeHistory = jest.fn();
const addScopeItem = jest.fn();
const updateScopeItem = jest.fn();
const deleteScopeItem = jest.fn();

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
jest.mock("@/modules/jobs/service", () => ({ jobScope: (...args: unknown[]) => jobScope(...args) }));
jest.mock("@/modules/jobs/scope-edits", () => ({
  scopeHistory: (...args: unknown[]) => scopeHistory(...args),
  addScopeItem: (...args: unknown[]) => addScopeItem(...args),
  updateScopeItem: (...args: unknown[]) => updateScopeItem(...args),
  deleteScopeItem: (...args: unknown[]) => deleteScopeItem(...args),
}));

import { GET, POST } from "@/app/api/m/v1/jobs/[id]/scope/route";
import { DELETE, PATCH } from "@/app/api/m/v1/jobs/[id]/scope/[itemId]/route";

/**
 * The scope of work from the app: read with its history, and changed line by
 * line through the web's own service — a write-up left out of an edit stays,
 * and a line that isn't on the job is a 404.
 */

const ctx = (permissions: string[]) => ({ user: { id: "u1" }, company: { id: "c1" }, permissions: new Set(permissions) });
const headers = { "content-type": "application/json", "x-nodo-company": "acme" };
const params = { params: Promise.resolve({ id: "j1", itemId: "s1" }) };
const call = (handler: typeof PATCH, method: string, body?: unknown) =>
  handler(new Request("http://localhost/api/m/v1/x", { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), params);

const line = { id: "s1", title: "Plaster", body: "<ul><li>Two coats</li></ul>", editedAt: null, editedBy: null };

beforeEach(() => {
  jest.resetAllMocks();
  mobileSessionFrom.mockResolvedValue({ id: "s1", userId: "u1" });
  buildCompanyContext.mockResolvedValue(ctx(["jobs.read", "scope.read", "scope.update"]));
  jobContextFor.mockImplementation(async (base, jobId) => ({ ctx: base, job: { id: jobId, name: "Job", closed: false } }));
  jobScope.mockResolvedValue([line]);
  scopeHistory.mockResolvedValue([
    {
      id: "h1",
      kind: "EDITED",
      before: { title: "Plaster", body: "<p>One   coat</p>" },
      after: { title: "Plaster", body: "<p>Two coats</p>" },
      createdAt: new Date("2026-12-01T00:00:00Z"),
      author: { name: "Ana", email: "a@x" },
    },
  ]);
  addScopeItem.mockResolvedValue("s2");
});

it("reads the lines and the history, the history's write-ups as plain words", async () => {
  const body = await (await call(GET, "GET")).json();
  expect(body.items[0]).toMatchObject({ id: "s1", title: "Plaster" });
  expect(body.history[0]).toMatchObject({ kind: "EDITED", before: { title: "Plaster", text: "One coat" }, after: { text: "Two coats" } });
});

it("adds a line, its write-up sanitised with the quote's profile", async () => {
  await call(POST, "POST", { title: " Paint ", body: '<p>Two <span style="color:#c92a2a">coats</span></p>' });
  expect(addScopeItem).toHaveBeenCalledWith(expect.anything(), "j1", { title: "Paint", body: "<p>Two coats</p>" });
});

it("keeps the write-up an edit doesn't send", async () => {
  await call(PATCH, "PATCH", { title: "Plastering" });
  expect(updateScopeItem).toHaveBeenCalledWith(expect.anything(), "j1", "s1", { title: "Plastering", body: line.body });
});

it("answers 404 for a line that isn't on the job", async () => {
  jobScope.mockResolvedValue([]);
  expect((await call(PATCH, "PATCH", { title: "X" })).status).toBe(404);
  deleteScopeItem.mockResolvedValue(false);
  expect((await call(DELETE, "DELETE")).status).toBe(404);
});

it("needs scope.update to change it, and scope.read too", async () => {
  buildCompanyContext.mockResolvedValue(ctx(["jobs.read", "scope.update"]));
  expect(await (await call(POST, "POST", { title: "X" })).json()).toEqual({ error: "forbidden", permission: "scope.read" });
  expect(addScopeItem).not.toHaveBeenCalled();
});
