import { richTextToPlain } from "@/lib/rich-text";
import { addScopeItem, scopeHistory, type ScopeSnapshot } from "@/modules/jobs/scope-edits";
import { scopeItemSchema } from "@/modules/jobs/scope-schema";
import { jobScope } from "@/modules/jobs/service";
import { jobIn } from "@/modules/mobile/jobs/guard";
import { scopeLineSchema } from "@/modules/mobile/jobs/schemas";
import { richText } from "@/modules/mobile/jobs/views";
import { mobileRoute, validate } from "@/modules/mobile/route";

/** A line as the history shows it: the title, and the write-up as plain words — the history is read, not edited. */
function snapshot(value: unknown) {
  const line = value as ScopeSnapshot | null;
  return line ? { title: line.title, text: richTextToPlain(line.body).trim().replace(/\s+/g, " ") } : null;
}

/**
 * The scope of work as it stands — what was sold, never what it cost — and
 * every change to it, newest first, with who made it and what the line said
 * before. Changing it is `scope.update`, which the job's own `permissions`
 * carry (off on a finished job).
 */
export const GET = mobileRoute({
  permission: "scope.read",
  handler: async ({ ctx: base, params }) => {
    const { ctx, job } = await jobIn(base, String(params.id), "scope.read");
    const [items, history] = await Promise.all([jobScope(ctx, job.id), scopeHistory(ctx, job.id)]);
    return {
      items: items.map((item) => ({
        id: item.id,
        title: item.title,
        body: richText(item.body),
        editedAt: item.editedAt?.toISOString() ?? null,
        editedBy: item.editedBy,
      })),
      history: history.map((change) => ({
        id: change.id,
        kind: change.kind,
        before: snapshot(change.before),
        after: snapshot(change.after),
        createdAt: change.createdAt.toISOString(),
        author: change.author,
      })),
    };
  },
});

/** A line at the end of the scope, its history and its timeline line written with it, as from the web. */
export const POST = mobileRoute({
  permission: "scope.update",
  body: scopeLineSchema,
  handler: async ({ ctx: base, params, body }) => {
    const { ctx, job } = await jobIn(base, String(params.id), "scope.update", "scope.read");
    const values = validate(scopeItemSchema, { title: body.title, body: body.body ?? "" });
    return { id: await addScopeItem(ctx, job.id, values) };
  },
});
