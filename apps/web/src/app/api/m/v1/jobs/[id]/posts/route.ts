import { BOARDS } from "@nodo/core/jobs/boards";
import { can, ForbiddenError } from "@/lib/auth/session";
import { postSchema } from "@/modules/jobs/board/schemas";
import { createPost, listPostCategories, listPosts, myDrafts, otherMembers } from "@/modules/jobs/board/service";
import { jobIn } from "@/modules/mobile/jobs/guard";
import { boardFrom } from "@/modules/mobile/jobs/posts";
import { postBodySchema } from "@/modules/mobile/jobs/schemas";
import { mobileRoute, MobileError, validate } from "@/modules/mobile/route";

/**
 * The Message Board's published posts, newest first, with `?category=<id>` to
 * narrow them — a line of each, not the post. The categories come along for
 * the filter as stored: a standard one carries its `key` and no name, and the
 * app translates it as the web does (`jobs.board.categories.<key>`). The
 * reader's own drafts come too, and — for somebody who may post — the people
 * "only the people I pick" picks from.
 *
 * `?board=confidential` is the confidential board instead, behind its own
 * `confidential.read`; anything else is the Message Board.
 */
export const GET = mobileRoute({
  handler: async ({ ctx: base, params, request }) => {
    const board = boardFrom(request);
    const { ctx, job } = await jobIn(base, String(params.id), BOARDS[board].read);
    const categories = await listPostCategories(ctx);
    const asked = new URL(request.url).searchParams.get("category");
    // An id that isn't one of this company's reads as no filter, as on the web.
    const categoryId = asked && categories.some((category) => category.id === asked) ? asked : null;
    const writes = can(ctx, BOARDS[board].create);
    const [posts, drafts, others] = await Promise.all([
      listPosts(ctx, job.id, board, categoryId),
      writes ? myDrafts(ctx, job.id, board) : [],
      writes ? otherMembers(ctx, job.id, board) : [],
    ]);

    return {
      categories,
      categoryId,
      posts: posts.map((post) => ({
        id: post.id,
        title: post.title,
        excerpt: post.excerpt,
        publishedAt: post.publishedAt!.toISOString(),
        author: post.author,
        category: post.category,
        commentCount: post._count.comments,
        fileCount: post._count.files,
      })),
      drafts: drafts.map((draft) => ({ id: draft.id, title: draft.title, updatedAt: draft.updatedAt.toISOString() })),
      others,
    };
  },
});

/** A new post on the board named, published or kept as a draft, as from the web. */
export const POST = mobileRoute({
  body: postBodySchema,
  handler: async ({ ctx: base, params, request, body }) => {
    const board = boardFrom(request);
    const { ctx, job } = await jobIn(base, String(params.id), BOARDS[board].create);
    if (!can(ctx, BOARDS[board].read)) throw new ForbiddenError(BOARDS[board].read);

    const values = validate(postSchema, { title: body.title, body: body.body ?? "", categoryId: body.categoryId ?? null });
    const outcome = await createPost(ctx, job.id, board, values, {
      publish: body.publish,
      uploads: body.uploads ?? [],
      notify: body.notify,
      notifyUserIds: body.notifyUserIds ?? [],
    });
    if (!outcome.ok) throw new MobileError(422, "files_refused");
    return { id: outcome.postId };
  },
});
