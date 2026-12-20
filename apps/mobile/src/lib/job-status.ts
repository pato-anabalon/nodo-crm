import type { BadgeTone } from "@/components/badge";
import type { JobStatus } from "@/lib/types";

/**
 * A job's status as a badge, said only when it isn't the ordinary one — the
 * web's job list does the same, so "Active" on every card says nothing.
 */
export const JOB_STATUS_TONE: Record<Exclude<JobStatus, "ACTIVE">, BadgeTone> = {
  ON_HOLD: "warning",
  COMPLETED: "success",
  ARCHIVED: "neutral",
};
