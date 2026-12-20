/** @jest-environment node */
const mobileSessionFrom = jest.fn();
const buildCompanyContext = jest.fn();
const jobContextFor = jest.fn();
const findEvent = jest.fn();
const getEvent = jest.fn();
const createEvent = jest.fn();
const updateEvent = jest.fn();
const deleteEvent = jest.fn();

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
jest.mock("@/modules/jobs/schedule/service", () => ({
  findEvent: (...args: unknown[]) => findEvent(...args),
  getEvent: (...args: unknown[]) => getEvent(...args),
  createEvent: (...args: unknown[]) => createEvent(...args),
  updateEvent: (...args: unknown[]) => updateEvent(...args),
  deleteEvent: (...args: unknown[]) => deleteEvent(...args),
}));

import { DELETE, GET, PATCH } from "@/app/api/m/v1/events/[id]/route";
import { POST } from "@/app/api/m/v1/jobs/[id]/events/route";

/**
 * Events from the app go through the web's `eventSchema` — days on the
 * company's calendar, times on its clocks — and an edit keeps the notes and
 * the people it isn't sent.
 */

const ctx = (permissions: string[]) => ({
  user: { id: "u1" },
  company: { id: "c1", timezone: "Pacific/Auckland" },
  permissions: new Set(permissions),
});
const headers = { "content-type": "application/json", "x-nodo-company": "acme" };
const call = (handler: (req: Request, ctx: { params: Promise<{ id: string }> }) => Promise<Response>, method: string, body?: unknown) =>
  handler(new Request("http://localhost/api/m/v1/x", { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), {
    params: Promise.resolve({ id: "x1" }),
  });

const detail = {
  id: "x1",
  title: "Scaffold",
  notes: "<ul><li>Formatted</li></ul>",
  allDay: false,
  isMilestone: false,
  startsOn: new Date("2026-12-21T00:00:00Z"),
  endsOn: new Date("2026-12-21T00:00:00Z"),
  // 07:30 and 16:00 in Auckland (UTC+13 in summer).
  startsAt: new Date("2026-12-20T18:30:00Z"),
  endsAt: new Date("2026-12-21T03:00:00Z"),
  participants: [{ user: { id: "u2", name: "Ana", email: "a@x", image: null } }],
  createdAt: new Date("2026-12-01T00:00:00Z"),
  createdBy: null,
  comments: [],
};

beforeEach(() => {
  jest.resetAllMocks();
  mobileSessionFrom.mockResolvedValue({ id: "s1", userId: "u1" });
  buildCompanyContext.mockResolvedValue(ctx(["jobs.read", "schedule.read", "schedule.create", "schedule.update", "schedule.delete"]));
  jobContextFor.mockImplementation(async (base, jobId) => ({ ctx: base, job: { id: jobId, name: "Job", closed: false } }));
  findEvent.mockResolvedValue({ id: "x1", jobId: "job-from-row", title: "Scaffold", createdById: null });
  getEvent.mockResolvedValue(detail);
  createEvent.mockResolvedValue("e2");
});

it("creates a one-day event: a blank end day is the start day", async () => {
  const response = await call(POST, "POST", {
    title: " Scaffold up ",
    allDay: false,
    startsOn: "2026-12-21",
    startTime: "07:30",
    endTime: "16:00",
    notes: "Bring the ladder",
    participantIds: ["u2"],
  });
  expect(await response.json()).toEqual({ id: "e2" });
  expect(createEvent).toHaveBeenCalledWith(
    expect.anything(),
    "x1",
    expect.objectContaining({ title: "Scaffold up", endsOn: "2026-12-21", startTime: "07:30", endTime: "16:00", notes: "<p>Bring the ladder</p>" }),
    ["u2"],
  );
});

it("refuses an end before the start with the web's key", async () => {
  const response = await call(POST, "POST", { title: "X", allDay: true, startsOn: "2026-12-21", endsOn: "2026-12-20" });
  expect(response.status).toBe(422);
  expect(await response.json()).toEqual({ error: "invalid", fields: { endsOn: ["jobs.validation.endBeforeStart"] } });
});

it("reads an event with its times on the company's clocks", async () => {
  const body = await (await call(GET, "GET")).json();
  expect(body.event).toMatchObject({ jobId: "job-from-row", startTime: "07:30", endTime: "16:00", startsOn: "2026-12-21" });
});

it("keeps the notes and the people an edit doesn't send", async () => {
  await call(PATCH, "PATCH", { title: "Scaffold", allDay: true, startsOn: "2026-12-22" });
  expect(updateEvent).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ id: "x1" }),
    expect.objectContaining({ notes: detail.notes, allDay: true, startsOn: "2026-12-22" }),
    ["u2"],
  );
});

it("deletes on the job read off the row, and needs schedule.read for anything", async () => {
  await call(DELETE, "DELETE");
  expect(deleteEvent).toHaveBeenCalledWith(expect.anything(), "job-from-row", "x1");

  buildCompanyContext.mockResolvedValue(ctx(["jobs.read", "schedule.delete"]));
  expect(await (await call(DELETE, "DELETE")).json()).toEqual({ error: "forbidden", permission: "schedule.read" });
});
