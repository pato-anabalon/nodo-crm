import { NotificationKind } from "@/generated/prisma/enums";
import { groupedKinds, preferenceGroupsFor } from "../preference-groups";
import { NOTIFICATION_KINDS, preferenceMap } from "../preferences";

describe("the notices, grouped for the app", () => {
  it("puts every kind in exactly one group", () => {
    const grouped = groupedKinds();
    expect(new Set(grouped).size).toBe(grouped.length);
    expect([...grouped].sort()).toEqual([...NOTIFICATION_KINDS].sort());
    expect([...grouped].sort()).toEqual(Object.values(NotificationKind).sort());
  });

  it("shows somebody on site only the jobs and the clock", () => {
    const groups = preferenceGroupsFor(new Set(["jobs.read", "timeclock.punch"]), preferenceMap([]));
    expect(groups.map((group) => group.group)).toEqual(["jobs", "clock"]);
  });

  it("shows sales to whoever reads leads or quotes", () => {
    expect(preferenceGroupsFor(new Set(["quotes.read"]), preferenceMap([])).map((group) => group.group)).toEqual(["sales"]);
  });

  it("carries each kind's switch as stored, unset ones on", () => {
    const groups = preferenceGroupsFor(new Set(["jobs.read"]), preferenceMap([{ kind: NotificationKind.JOB_POST, enabled: false }]));
    const kinds = groups[0].kinds;
    expect(kinds.find((entry) => entry.kind === NotificationKind.JOB_POST)?.enabled).toBe(false);
    expect(kinds.find((entry) => entry.kind === NotificationKind.JOB_EVENT)?.enabled).toBe(true);
  });
});
