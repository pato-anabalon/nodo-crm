import { z } from "zod";
import { uploadsSchema } from "@/modules/jobs/board/schemas";
import { orderSchema } from "@/modules/jobs/todos/schemas";

/**
 * What the app posts. To-do notes and comments are **plain text**, and become
 * HTML on the server, through the same schemas the web saves with.
 */

const day = z.string().nullable().optional();
const ids = z.array(z.string().min(1).max(64)).max(200);

export const todoCreateSchema = z.object({
  title: z.string(),
  notes: z.string().max(20_000).optional(),
  startsOn: day,
  dueOn: day,
  assigneeIds: ids.optional(),
  uploads: uploadsSchema.optional(),
});

/**
 * Only what is sent changes. Notes left out keep what the web wrote, which is
 * how a person fixing a date from the phone doesn't flatten a formatted list.
 */
export const todoUpdateSchema = z.object({
  title: z.string().optional(),
  notes: z.string().max(20_000).optional(),
  startsOn: day,
  dueOn: day,
  listId: z.string().min(1).max(64).optional(),
  assigneeIds: ids.optional(),
  /** Added to what the to-do already carries. */
  uploads: uploadsSchema.optional(),
  /** Taken off it; only ids that really are its own count. */
  removeFileIds: ids.optional(),
});

/** A to-do list: a stage of the work. The description is plain text, like a to-do's notes. */
export const todoListCreateSchema = z.object({
  name: z.string(),
  description: z.string().max(20_000).optional(),
});

/** Only what is sent changes, so renaming from the phone keeps a description formatted on the web. */
export const todoListUpdateSchema = z.object({
  name: z.string().optional(),
  description: z.string().max(20_000).optional(),
});

/** A new order for a job's lists, or for a list's open to-dos: every id, each once. */
export const orderBodySchema = z.object({ ids: orderSchema });

/** Rewriting a comment: its text, files added, files taken off. */
export const commentUpdateSchema = z.object({
  body: z.string().max(20_000).default(""),
  uploads: uploadsSchema.optional(),
  removeFileIds: ids.optional(),
});

export const completionSchema = z.object({ done: z.boolean() });

/** A comment or a chat message: text, files, or both. */
export const textSchema = z.object({ body: z.string().max(20_000).default(""), uploads: uploadsSchema.optional() });

/**
 * Asking to upload one file. The server builds the path from the name, under
 * this job's prefix; `size` is what the file weighs as it will be sent (after
 * the phone compressed it), so a refusal comes before the bytes go anywhere.
 * The store enforces the same cap on the upload itself.
 */
export const uploadTokenSchema = z.object({
  name: z.string().trim().min(1, "validation.required").max(255),
  size: z.number().int().positive(),
  /** The gallery copy of a photo or a PDF's first page, which goes up beside the file. */
  thumbnail: z.boolean().default(false),
});

/** Filing uploaded files into Docs, at the top or in a folder of this job. */
export const fileRegisterSchema = z.object({
  folderId: z.string().min(1).max(64).nullable().default(null),
  uploads: uploadsSchema.min(1, "validation.required"),
});

const name = z.string().trim().min(1, "validation.required").max(255);

/** A new folder in Docs, at the top or inside one of this job's. */
export const folderCreateSchema = z.object({ name, parentId: z.string().min(1).max(64).nullable().default(null) });

/** Renaming a folder. */
export const folderUpdateSchema = z.object({ name });

/** A filed file renamed, moved (`folderId` null is the top), or both. */
export const fileUpdateSchema = z.object({
  name: name.optional(),
  folderId: z.string().min(1).max(64).nullable().optional(),
});

/**
 * An event as the app sends it: days on the company's calendar and times on
 * its clocks ("07:30"), checked and turned into instants by the web's own
 * `eventSchema` and service. Notes are plain text; left out on an edit, they
 * keep what the web wrote.
 */
export const eventBodySchema = z.object({
  title: z.string(),
  notes: z.string().max(20_000).optional(),
  allDay: z.boolean(),
  startsOn: z.string(),
  endsOn: z.string().nullable().optional(),
  startTime: z.string().nullable().optional(),
  endTime: z.string().nullable().optional(),
  milestone: z.boolean().default(false),
  participantIds: ids.optional(),
});

/**
 * A post as the app writes it. The body is HTML from the app's editor and is
 * sanitised with the board's `full` profile by the web's own `postSchema`;
 * left out on an edit, it stays — which is how a post with a table, which
 * the phone can't edit, keeps it while its title or files change.
 */
export const postBodySchema = z.object({
  title: z.string(),
  body: z.string().max(200_000).optional(),
  categoryId: z.string().max(64).nullable().optional(),
  /** Out now, or kept as the author's draft. A published post stays published. */
  publish: z.boolean().default(true),
  notify: z.enum(["followers", "selected", "nobody"]).default("followers"),
  notifyUserIds: ids.optional(),
  uploads: uploadsSchema.optional(),
  removeFileIds: ids.optional(),
});

/**
 * A line of the scope of work: a title and a write-up in the quote's `basic`
 * rich text, HTML from the app's editor. Left out on an edit, the write-up
 * stays as it was.
 */
export const scopeLineSchema = z.object({ title: z.string(), body: z.string().max(100_000).optional() });

/** The job's own fields; what isn't sent keeps its value. */
export const jobUpdateSchema = z.object({
  name: z.string().optional(),
  description: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  color: z.string().nullable().optional(),
});

export const jobDatesBodySchema = z.object({ startsOn: z.string().nullable(), endsOn: z.string().nullable() });

export const jobStatusBodySchema = z.object({ status: z.string() });

export const membersBodySchema = z.object({ userIds: ids.min(1) });

export const followingSchema = z.object({ following: z.boolean() });

/** The longest window the schedule is read over at once: a quarter, and then some. */
export const MAX_SCHEDULE_DAYS = 100;
