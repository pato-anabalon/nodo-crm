import { elapsed } from "@nodo/core/relative-time";
import { useTranslations } from "use-intl";

/**
 * Words are the reader's language; dates are the company's format
 * (`formatLocale`), the same split the web makes. A day travels as
 * `YYYY-MM-DD` and is already the company's own calendar day, so it is drawn
 * in UTC — reading it in the phone's zone could move it a day.
 */
export function formatDay(day: string, formatLocale: string): string {
  return new Intl.DateTimeFormat(formatLocale, { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${day}T00:00:00Z`),
  );
}

export function useElapsed(formatLocale: string, timeZone: string) {
  const t = useTranslations("common.elapsed");
  return (iso: string) => {
    const at = new Date(iso);
    const gap = elapsed(at);
    if (gap.unit === "date") {
      return new Intl.DateTimeFormat(formatLocale, { day: "numeric", month: "short", timeZone }).format(at);
    }
    return gap.unit === "now" ? t("now") : t(gap.unit, { value: gap.value });
  };
}

/** A timeline heading: the weekday too, since "Tuesday" is how people place last week. */
export function formatDayHeading(day: string, formatLocale: string): string {
  return new Intl.DateTimeFormat(formatLocale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(
    new Date(`${day}T00:00:00Z`),
  );
}

/** The time of an instant, on the company's clock. */
export function formatTime(iso: string, formatLocale: string, timeZone: string): string {
  return new Intl.DateTimeFormat(formatLocale, { hour: "numeric", minute: "2-digit", timeZone }).format(new Date(iso));
}

/** A time of day written on the company's clock ("07:30" → "7:30 am"), with no day or zone to move it. */
export function formatClock(time: string, formatLocale: string): string {
  const [hour, minute] = time.split(":").map(Number);
  return new Intl.DateTimeFormat(formatLocale, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(
    new Date(Date.UTC(1970, 0, 1, hour, minute)),
  );
}

/** A file's weight as people read it: "820 KB", "2.4 MB" — in the company's way of writing numbers. */
export function formatSize(bytes: number, formatLocale: string): string {
  const [value, unit] = bytes >= 1024 * 1024 ? [bytes / (1024 * 1024), "MB"] : [Math.max(1, Math.round(bytes / 1024)), "KB"];
  return `${new Intl.NumberFormat(formatLocale, { maximumFractionDigits: unit === "MB" ? 1 : 0 }).format(value)} ${unit}`;
}
