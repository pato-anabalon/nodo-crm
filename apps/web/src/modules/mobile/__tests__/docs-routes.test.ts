/** @jest-environment node */
const mobileSessionFrom = jest.fn();
const buildCompanyContext = jest.fn();
const jobContextFor = jest.fn();
const findFolder = jest.fn();
const findFile = jest.fn();
const createFolder = jest.fn();
const renameFolder = jest.fn();
const deleteFolder = jest.fn();
const renameFile = jest.fn();
const moveFile = jest.fn();
const deleteFile = jest.fn();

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
jest.mock("@/modules/jobs/files-service", () => ({
  findFolder: (...args: unknown[]) => findFolder(...args),
  findFile: (...args: unknown[]) => findFile(...args),
  createFolder: (...args: unknown[]) => createFolder(...args),
  renameFolder: (...args: unknown[]) => renameFolder(...args),
  deleteFolder: (...args: unknown[]) => deleteFolder(...args),
  renameFile: (...args: unknown[]) => renameFile(...args),
  moveFile: (...args: unknown[]) => moveFile(...args),
  deleteFile: (...args: unknown[]) => deleteFile(...args),
}));

import { DELETE as deleteFileRoute, PATCH as patchFile } from "@/app/api/m/v1/files/[id]/route";
import { DELETE as deleteFolderRoute, PATCH as patchFolder } from "@/app/api/m/v1/folders/[id]/route";
import { POST as postFolder } from "@/app/api/m/v1/jobs/[id]/folders/route";

/**
 * Docs from the app, under the web's rules: a folder or a file is changed on
 * the job read off its row, with `files.read` too, and somebody else's only
 * with `jobs.moderate`.
 */

const ctx = (permissions: string[]) => ({ user: { id: "u1" }, company: { id: "c1" }, permissions: new Set(permissions) });
const headers = { "content-type": "application/json", "x-nodo-company": "acme" };
const call = (handler: (req: Request, ctx: { params: Promise<{ id: string }> }) => Promise<Response>, method: string, body?: unknown) =>
  handler(new Request("http://localhost/api/m/v1/x", { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), {
    params: Promise.resolve({ id: "x1" }),
  });

beforeEach(() => {
  jest.resetAllMocks();
  mobileSessionFrom.mockResolvedValue({ id: "s1", userId: "u1" });
  buildCompanyContext.mockResolvedValue(ctx(["jobs.read", "files.read", "files.create", "files.update", "files.delete"]));
  jobContextFor.mockImplementation(async (base, jobId) => ({ ctx: base, job: { id: jobId, name: "Job", closed: false } }));
  findFolder.mockResolvedValue({ id: "x1", jobId: "job-from-row", name: "Plans", createdById: "u1" });
  findFile.mockResolvedValue({ id: "x1", jobId: "job-from-row", name: "a.pdf", uploadedById: "u1" });
  moveFile.mockResolvedValue(true);
});

it("makes a folder inside one of the job's, and answers 404 for a parent that isn't", async () => {
  createFolder.mockResolvedValueOnce("f2");
  const made = await call(postFolder, "POST", { name: " Photos ", parentId: "f1" });
  expect(await made.json()).toEqual({ id: "f2" });
  expect(createFolder).toHaveBeenCalledWith(expect.anything(), "x1", "f1", "Photos");

  createFolder.mockResolvedValueOnce(null);
  expect((await call(postFolder, "POST", { name: "X", parentId: "elsewhere" })).status).toBe(404);
});

it("refuses a nameless folder with the web's key", async () => {
  const response = await call(postFolder, "POST", { name: "  " });
  expect(response.status).toBe(422);
  expect(await response.json()).toEqual({ error: "invalid", fields: { name: ["validation.required"] } });
});

it("renames and deletes a folder on the job read off its row", async () => {
  await call(patchFolder, "PATCH", { name: "Drawings" });
  expect(renameFolder).toHaveBeenCalledWith(expect.anything(), "job-from-row", "x1", "Drawings");
  await call(deleteFolderRoute, "DELETE");
  expect(deleteFolder).toHaveBeenCalledWith(expect.anything(), "job-from-row", "x1");
});

it("moves a file to the top and renames it in one call", async () => {
  expect((await call(patchFile, "PATCH", { folderId: null, name: "Plan B.pdf" })).status).toBe(200);
  expect(moveFile).toHaveBeenCalledWith(expect.anything(), "job-from-row", "x1", null);
  expect(renameFile).toHaveBeenCalledWith(expect.anything(), "job-from-row", "x1", "Plan B.pdf");
});

it("leaves the folder alone when only the name is sent, and answers 404 for another job's folder", async () => {
  await call(patchFile, "PATCH", { name: "Renamed" });
  expect(moveFile).not.toHaveBeenCalled();

  moveFile.mockResolvedValueOnce(false);
  expect((await call(patchFile, "PATCH", { folderId: "elsewhere" })).status).toBe(404);
});

it("needs jobs.moderate for somebody else's file, and files.read for any", async () => {
  findFile.mockResolvedValue({ id: "x1", jobId: "job-from-row", name: "a.pdf", uploadedById: "u2" });
  const refused = await call(deleteFileRoute, "DELETE");
  expect(await refused.json()).toEqual({ error: "forbidden", permission: "jobs.moderate" });
  expect(deleteFile).not.toHaveBeenCalled();

  buildCompanyContext.mockResolvedValue(ctx(["jobs.read", "files.delete", "jobs.moderate"]));
  expect(await (await call(deleteFileRoute, "DELETE")).json()).toEqual({ error: "forbidden", permission: "files.read" });

  buildCompanyContext.mockResolvedValue(ctx(["jobs.read", "files.read", "files.delete", "jobs.moderate"]));
  expect((await call(deleteFileRoute, "DELETE")).status).toBeLessThan(300);
  expect(deleteFile).toHaveBeenCalledWith(expect.anything(), "job-from-row", "x1");
});
