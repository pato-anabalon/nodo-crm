import { endBoundByStart, hourAfter, settleTimes } from "../times";

const event = { allDay: false, startsOn: "2026-12-21", endsOn: null, startTime: "08:00", endTime: "09:00" };

describe("an hour after", () => {
  it("adds an hour", () => expect(hourAfter("07:30")).toBe("08:30"));
  it("stops at the last step of the day", () => expect(hourAfter("23:20")).toBe("23:55"));
  it("never goes before the time it started from", () => expect(hourAfter("23:58")).toBe("23:58"));
});

describe("the end time held to the start", () => {
  it("binds a timed event that ends the day it starts", () => {
    expect(endBoundByStart(event)).toBe(true);
    expect(endBoundByStart({ ...event, endsOn: "2026-12-21" })).toBe(true);
  });

  it("frees it on a later day, or all day", () => {
    expect(endBoundByStart({ ...event, endsOn: "2026-12-22" })).toBe(false);
    expect(endBoundByStart({ ...event, allDay: true })).toBe(false);
  });

  it("moves an end the new start passed to an hour after it", () => {
    expect(settleTimes({ ...event, startTime: "10:15" }).endTime).toBe("11:15");
  });

  it("leaves an end that is still after the start, or equal to it, alone", () => {
    expect(settleTimes({ ...event, startTime: "08:30" })).toEqual({ ...event, startTime: "08:30" });
    expect(settleTimes({ ...event, startTime: "09:00" }).endTime).toBe("09:00");
  });

  it("moves it when the end day comes back to the start day", () => {
    expect(settleTimes({ ...event, endsOn: null, startTime: "18:00", endTime: "07:00" }).endTime).toBe("19:00");
    expect(settleTimes({ ...event, endsOn: "2026-12-22", startTime: "18:00", endTime: "07:00" }).endTime).toBe("07:00");
  });
});
