/** @jest-environment node */
const mobileSessionFrom = jest.fn();
const buildCompanyContext = jest.fn();
const preferencesOf = jest.fn();
const setPreference = jest.fn();

jest.mock("@/modules/mobile/session", () => ({ mobileSessionFrom: (...args: unknown[]) => mobileSessionFrom(...args) }));
jest.mock("@/lib/auth/session", () => ({
  ForbiddenError: class extends Error {},
  buildCompanyContext: (...args: unknown[]) => buildCompanyContext(...args),
  can: (ctx: { permissions: Set<string> }, permission: string) => ctx.permissions.has(permission),
}));
jest.mock("@/modules/notifications/preferences-service", () => ({
  preferencesOf: (...args: unknown[]) => preferencesOf(...args),
  setPreference: (...args: unknown[]) => setPreference(...args),
}));

import { GET, PUT } from "@/app/api/m/v1/notification-preferences/route";
import { preferenceMap } from "@/modules/notifications/preferences";

/** The app's notice switches: only the groups the profile reaches, and one kind at a time. */

const headers = { "content-type": "application/json", "x-nodo-company": "acme" };
const route = { params: Promise.resolve({}) };

beforeEach(() => {
  jest.resetAllMocks();
  mobileSessionFrom.mockResolvedValue({ id: "s1", userId: "u1" });
  buildCompanyContext.mockResolvedValue({ user: { id: "u1" }, company: { id: "c1" }, permissions: new Set(["jobs.read", "timeclock.punch"]) });
  preferencesOf.mockResolvedValue(preferenceMap([{ kind: "JOB_POST", enabled: false }]));
});

it("lists the jobs and the clock for somebody on site, with their switches", async () => {
  const { groups } = await (await GET(new Request("http://localhost/api/m/v1/notification-preferences", { headers }), route)).json();
  expect(groups.map((group: { group: string }) => group.group)).toEqual(["jobs", "clock"]);
  expect(groups[0].kinds).toContainEqual({ kind: "JOB_POST", enabled: false });
});

it("turns one kind off, and refuses one that doesn't exist", async () => {
  const put = (body: unknown) =>
    PUT(new Request("http://localhost/api/m/v1/notification-preferences", { method: "PUT", headers, body: JSON.stringify(body) }), route);
  expect(await (await put({ kind: "JOB_EVENT", enabled: false })).json()).toEqual({ kind: "JOB_EVENT", enabled: false });
  expect(setPreference).toHaveBeenCalledWith(expect.anything(), "JOB_EVENT", false);
  expect((await put({ kind: "NOPE", enabled: false })).status).toBe(422);
});
