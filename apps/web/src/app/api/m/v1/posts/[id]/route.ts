import { BOARDS } from "@nodo/core/jobs/boards";
import { canTouch } from "@nodo/core/jobs/rules";
import { postSchema } from "@/modules/jobs/board/schemas";
import { deletePost, findPost, getPost, updatePost } from "@/modules/jobs/board/service";
import { found, jobIn } from "@/modules/mobile/jobs/guard";
import { postIn } from "@/modules/mobile/jobs/posts";
import { postBodySchema } from "@/modules/mobile/jobs/schemas";
import { commentView, fileView, richText } from "@/modules/mobile/jobs/views";
import { mobileRoute, MobileError, validate } from "@/modules/mobile/route";

/**
 * One post with its files and its conversation. The body is the board's
 * `full` rich text, sanitised again on the way out. A draft is its author's
 * alone: anybody else gets the 404 a post that doesn't exist gets. A
 * confidential post answers to `confidential.read`, never to the Message
 * Board's permission. Whether it may be edited or deleted comes as flags.
 */
export const GET = mobileRoute({
  handler: async ({ ctx: base, params }) => {
    const row = found(await findPost(base, String(params.id)));
    const rules = BOARDS[row.board];
    const { ctx } = await jobIn(base, row.jobId, rules.read);
    const post = found(await getPost(ctx, row.jobId, row.board, row.id));

    return {
      post: {
        id: post.id,
        jobId: post.jobId,
        board: post.board,
        title: post.title,
        body: richText(post.body) ?? "",
        draft: post.publishedAt === null,
        publishedAt: post.publishedAt?.toISOString() ?? null,
        editedAt: post.editedAt?.toISOString() ?? null,
        author: post.author,
        category: post.category,
        files: post.files.map(fileView),
        comments: post.comments.map((comment) => commentView(ctx, comment)),
        canUpdate: canTouch(ctx.user.id, ctx.permissions, rules.update, post.authorId),
        canDelete: canTouch(ctx.user.id, ctx.permissions, rules.delete, post.authorId),
      },
    };
  },
});

/**
 * Saves the post as the form has it: a draft may go out on the way, a
 * published post is marked edited. A body left out keeps the one stored.
 */
export const PATCH = mobileRoute({
  body: postBodySchema,
  handler: async ({ ctx: base, params, body }) => {
    const { ctx, post } = await postIn(base, String(params.id), "update");
    const current = found(await getPost(ctx, post.jobId, post.board, post.id));
    const values = validate(postSchema, {
      title: body.title,
      body: body.body ?? current.body,
      categoryId: body.categoryId === undefined ? (current.category?.id ?? null) : body.categoryId,
    });
    const outcome = await updatePost(ctx, post, values, {
      publish: body.publish,
      uploads: body.uploads ?? [],
      removeFileIds: body.removeFileIds ?? [],
      notify: body.notify,
      notifyUserIds: body.notifyUserIds ?? [],
    });
    if (!outcome.ok) throw new MobileError(422, "files_refused");
    return { id: post.id };
  },
});

/** The post with its comments and every file on either, and its lines on the timeline. */
export const DELETE = mobileRoute({
  handler: async ({ ctx: base, params }) => {
    const { ctx, post } = await postIn(base, String(params.id), "delete");
    await deletePost(ctx, post.jobId, post.id);
  },
});
