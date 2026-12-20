/** @jest-environment node */
const mobileSessionFrom = jest.fn();
const buildCompanyContext = jest.fn();
const jobContextFor = jest.fn();
const getJob = jest.fn();
const updateJob = jest.fn();
const setJobDates = jest.fn();
const setJobStatus = jest.fn();
const finishJob = jest.fn();
const reopenJob = jest.fn();
const addJobMembers = jest.fn();
const removeJobMember = jest.fn();
const setFollowing = jest.fn();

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
jest.mock("@/modules/jobs/service", () => ({
  getJob: (...args: unknown[]) => getJob(...args),
  updateJob: (...args: unknown[]) => updateJob(...args),
  setJobDates: (...args: unknown[]) => setJobDates(...args),
  setJobStatus: (...args: unknown[]) => setJobStatus(...args),
  finishJob: (...args: unknown[]) => finishJob(...args),
  reopenJob: (...args: unknown[]) => reopenJob(...args),
  addJobMembers: (...args: unknown[]) => addJobMembers(...args),
  removeJobMember: (...args: unknown[]) => removeJobMember(...args),
  setFollowing: (...args: unknown[]) => setFollowing(...args),
}));

import { PATCH } from "@/app/api/m/v1/jobs/[id]/route";
import { PUT as putDates } from "@/app/api/m/v1/jobs/[id]/dates/route";
import { PUT as putStatus } from "@/app/api/m/v1/jobs/[id]/status/route";
import { POST as finish } from "@/app/api/m/v1/jobs/[id]/finish/route";
import { POST as addMembers } from "@/app/api/m/v1/jobs/[id]/members/route";
import { PUT as putFollowing } from "@/app/api/m/v1/jobs/[id]/following/route";

/**
 * Managing a job from the app, each act behind the web's own permission —
 * `jobs.update`, `jobs.dates`, `jobs.finish`, `jobs.members` — through the
 * web's own services and schemas.
 */

const ctx = (permissions: string[]) => ({ user: { id: "u1" }, company: { id: "c1" }, permissions: new Set(permissions) });
const headers = { "content-type": "application/json", "x-nodo-company": "acme" };
const route = { params: Promise.resolve({ id: "j1" }) };
const call = (handler: typeof PATCH, method: string, body?: unknown) =>
  handler(new Request("http://localhost/api/m/v1/x", { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), route);

beforeEach(() => {
  jest.resetAllMocks();
  mobileSessionFrom.mockResolvedValue({ id: "s1", userId: "u1" });
  buildCompanyContext.mockResolvedValue(ctx(["jobs.read", "jobs.update", "jobs.dates", "jobs.finish", "jobs.members"]));
  jobContextFor.mockImplementation(async (base, jobId, permission) =>
    base.permissions.has(permission) ? { ctx: base, job: { id: jobId, name: "Job", closed: false } } : null,
  );
  getJob.mockResolvedValue({ id: "j1", name: "12 Irene Ave", description: "Two storeys", address: "12 Irene Ave", color: null });
});

it("renames a job and keeps what it isn't sent", async () => {
  expect((await call(PATCH, "PATCH", { name: " 14 Irene Ave " })).status).toBe(200);
  expect(updateJob).toHaveBeenCalledWith(expect.anything(), "j1", {
    name: "14 Irene Ave",
    description: "Two storeys",
    address: "12 Irene Ave",
    color: null,
  });
});

it("moves the dates behind jobs.dates, refusing an end before the start", async () => {
  await call(putDates, "PUT", { startsOn: "2026-12-01", endsOn: null });
  expect(setJobDates).toHaveBeenCalledWith(expect.anything(), "j1", { startsOn: new Date("2026-12-01T00:00:00Z"), endsOn: null });

  const refused = await call(putDates, "PUT", { startsOn: "2026-12-10", endsOn: "2026-12-01" });
  expect(await refused.json()).toEqual({ error: "invalid", fields: { endsOn: ["jobs.validation.endBeforeStart"] } });
});

it("sets a status but never completed, which is finishing's", async () => {
  await call(putStatus, "PUT", { status: "ON_HOLD" });
  expect(setJobStatus).toHaveBeenCalledWith(expect.anything(), "j1", "ON_HOLD");

  const refused = await call(putStatus, "PUT", { status: "COMPLETED" });
  expect(await refused.json()).toEqual({ error: "invalid_status" });
  expect(setJobStatus).toHaveBeenCalledTimes(1);
});

it("finishes only with jobs.finish", async () => {
  buildCompanyContext.mockResolvedValue(ctx(["jobs.read", "jobs.update"]));
  expect(await (await call(finish, "POST")).json()).toEqual({ error: "forbidden", permission: "jobs.finish" });
  expect(finishJob).not.toHaveBeenCalled();
});

it("adds people, and asks for somebody", async () => {
  addJobMembers.mockResolvedValue(["u2"]);
  expect(await (await call(addMembers, "POST", { userIds: ["u2"] })).json()).toEqual({ added: ["u2"] });
  // The app's button needs somebody ticked; the route refuses an empty list anyway.
  expect((await call(addMembers, "POST", { userIds: [] })).status).toBe(422);
});

it("lets anybody who reads the job choose whether they follow it", async () => {
  buildCompanyContext.mockResolvedValue(ctx(["jobs.read"]));
  expect(await (await call(putFollowing, "PUT", { following: false })).json()).toEqual({ following: false });
  expect(setFollowing).toHaveBeenCalledWith(expect.anything(), "j1", false);
});
