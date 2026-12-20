import { NotificationKind } from "@/generated/prisma/enums";

/**
 * The notices grouped by the part of the platform they come from, and which
 * groups a profile can receive at all. Somebody who works on site and never
 * sees a lead has nothing to decide about "New lead", so the app shows them
 * only the groups their profile reaches — jobs and the clock, typically.
 *
 * Pure, so the grouping is checked without a database; a test holds every
 * kind to exactly one group, so a new kind can't arrive with no switch.
 */
export type PreferenceGroup = "sales" | "jobs" | "clock";

export const PREFERENCE_GROUPS: Record<PreferenceGroup, readonly NotificationKind[]> = {
  sales: [
    NotificationKind.LEAD_RECEIVED,
    NotificationKind.LEAD_ASSIGNED,
    NotificationKind.QUOTE_OPENED,
    NotificationKind.QUOTE_DECIDED,
    NotificationKind.QUOTE_EXPIRED_OPENED,
    NotificationKind.QUOTE_UPDATED,
    NotificationKind.CLIENT_MESSAGE,
    NotificationKind.QUOTE_EXPIRING,
    NotificationKind.TASK_ASSIGNED,
    NotificationKind.TASK_DUE,
    NotificationKind.INGEST_FAILING,
  ],
  jobs: [
    NotificationKind.JOB_ADDED,
    NotificationKind.JOB_POST,
    NotificationKind.JOB_COMMENT,
    NotificationKind.JOB_TODO_ASSIGNED,
    NotificationKind.JOB_TODO_COMPLETED,
    NotificationKind.JOB_TODO_DUE,
    NotificationKind.JOB_EVENT,
    NotificationKind.JOB_CHAT_MENTION,
    NotificationKind.JOB_FINISHED,
  ],
  clock: [NotificationKind.TIMECLOCK_AUTO_OUT, NotificationKind.TIMECLOCK_LEFT_OPEN],
};

/** Whether a profile reaches the part of the platform a group's notices come from. */
const REACHES: Record<PreferenceGroup, (permissions: ReadonlySet<string>) => boolean> = {
  sales: (permissions) => permissions.has("leads.read") || permissions.has("quotes.read"),
  jobs: (permissions) => permissions.has("jobs.read"),
  clock: (permissions) => permissions.has("timeclock.punch") || permissions.has("timeclock.read.all"),
};

/** The groups this profile can receive, in the order the settings show them, each with its kinds on or off. */
export function preferenceGroupsFor(permissions: ReadonlySet<string>, enabled: Record<NotificationKind, boolean>) {
  return (["jobs", "clock", "sales"] as const)
    .filter((group) => REACHES[group](permissions))
    .map((group) => ({ group, kinds: PREFERENCE_GROUPS[group].map((kind) => ({ kind, enabled: enabled[kind] })) }));
}

/** Every kind once, in some group — the test's question, kept here beside the list. */
export function groupedKinds(): NotificationKind[] {
  return Object.values(PREFERENCE_GROUPS).flat();
}
