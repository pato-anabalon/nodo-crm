/**
 * Times of day as the server reads them, `HH:MM` on the company's clock. The
 * web refuses an event that ends before it starts on the same day; these keep
 * the form from ever asking it to.
 */

const toMinutes = (time: string) => {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
};
const fromMinutes = (total: number) => `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;

/** An hour after `time`, kept inside the day — the last step of the picker, or `time` itself if that's later. */
export function hourAfter(time: string): string {
  const start = toMinutes(time);
  return fromMinutes(Math.max(start, Math.min(start + 60, 23 * 60 + 55)));
}

type Timed = { allDay: boolean; startsOn: string; endsOn: string | null; startTime: string | null; endTime: string | null };

/** Whether the end time is held to the start time: a timed event that ends on the day it starts. */
export function endBoundByStart(values: Timed): boolean {
  return !values.allDay && (values.endsOn === null || values.endsOn === values.startsOn);
}

/**
 * The form after a change, put right: an end time that a new start (or the
 * end day coming back to the start day) left before the start moves to an
 * hour after it, rather than waiting for the server to refuse it.
 */
export function settleTimes<T extends Timed>(values: T): T {
  const { startTime, endTime } = values;
  if (!endBoundByStart(values) || !startTime || !endTime || endTime >= startTime) return values;
  return { ...values, endTime: hourAfter(startTime) };
}
