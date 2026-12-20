import { Link, router, Stack, useLocalSearchParams } from "expo-router";
import { ChevronRight, FilePen, MessageCircle, Paperclip, Plus } from "lucide-react-native";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Text } from "@/components/text";
import { BoardSkeleton } from "@/components/skeleton";
import { useTranslations } from "use-intl";
import { Avatar, personName } from "@/components/avatars";
import { Failed, HeaderButton } from "@/components/screen";
import { useCategoryName } from "@/lib/board";
import { useColor } from "@/lib/brand";
import { useErrorText } from "@/lib/errors";
import { useElapsed } from "@/lib/format";
import { canOn, useBoard, useJob, useMe } from "@/lib/queries";
import { usePullRefresh } from "@/lib/pull-refresh";
import type { PostCategory, PostSummary } from "@/lib/types";
import { brandWash, cardShadow } from "@/lib/surface";
import { Badge } from "@/components/badge";

export default function BoardScreen() {
  return <BoardList />;
}

/**
 * A board: published posts, newest first, a line of each, with the
 * categories to narrow them, and the reader's own drafts above them. The
 * header writes a new post. The Message Board, or with `confidential` the
 * job's confidential board — the server decides who may read and write which.
 */
export function BoardList({ confidential = false }: { confidential?: boolean }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations();
  const errorText = useErrorText();
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const board = useBoard(id, categoryId, confidential);
  const pull = usePullRefresh(() => board.refetch());
  const job = useJob(id);
  const spinner = useColor("muted-foreground");
  const canPost = canOn(job.data, confidential ? "confidential.create" : "messages.create");
  const header = (
    <Stack.Screen
      options={{
        headerRight: canPost
          ? () => (
              <HeaderButton
                icon={Plus}
                label={t("jobs.board.newPost")}
                onPress={() =>
                  router.push({ pathname: "/jobs/[id]/posts/new", params: { id, ...(confidential ? { board: "confidential" } : {}) } })
                }
              />
            )
          : undefined,
      }}
    />
  );

  if (board.isPending || job.isPending) return <BoardSkeleton />;
  if (!board.data) return <Failed text={errorText(board.error)} retry={() => board.refetch()} retryLabel={t("mobile.retry")} />;

  const { categories, posts, drafts } = board.data;

  return (
    <>
      {header}
      <ScrollView
        contentContainerClassName="gap-stack-loose pb-section pt-stack"
        refreshControl={<RefreshControl {...pull} tintColor={spinner} />}
      >
        {drafts.length ? <Drafts drafts={drafts} /> : null}
        {categories.length ? <Categories categories={categories} selected={categoryId} onSelect={setCategoryId} /> : null}
        <View className={`gap-stack px-gutter ${board.isPlaceholderData ? "opacity-50" : ""}`}>
          {posts.length === 0 ? (
            <Text className="py-section text-center text-callout text-muted-foreground">
              {t(categoryId ? "jobs.board.emptyCategory" : confidential ? "jobs.board.confidential.empty" : "jobs.board.empty")}
            </Text>
          ) : (
            posts.map((post) => <PostRow key={post.id} post={post} />)
          )}
        </View>
      </ScrollView>
    </>
  );
}

/** The reader's own drafts, which nobody else sees: each opens to be finished. */
function Drafts({ drafts }: { drafts: { id: string; title: string; updatedAt: string }[] }) {
  const t = useTranslations("jobs.board");
  const { data: me } = useMe();
  const ago = useElapsed(me?.company.formatLocale ?? "en-NZ", me?.company.timezone ?? "UTC");
  const icon = useColor("warning");
  const chevron = useColor("muted-foreground");

  return (
    <View className="gap-stack px-gutter">
      <Text className="text-label text-muted-foreground">{t("yourDrafts", { count: drafts.length })}</Text>
      <View className="overflow-hidden rounded-xl border border-muted bg-card" style={cardShadow}>
        {drafts.map((draft, index) => (
          <Link key={draft.id} href={{ pathname: "/posts/[id]", params: { id: draft.id } }} asChild>
            <Pressable
              accessibilityRole="button"
              className={`min-h-14 flex-row items-center gap-3 px-card-pad py-3 active:bg-muted ${index ? "border-t border-border" : ""}`}
            >
              <FilePen size={20} color={icon} />
              <View className="flex-1 gap-0.5">
                <Text className="text-callout text-card-foreground" numberOfLines={1}>
                  {draft.title}
                </Text>
                <Text className="text-footnote text-muted-foreground">{t("draftSaved", { when: ago(draft.updatedAt) })}</Text>
              </View>
              <ChevronRight size={18} color={chevron} />
            </Pressable>
          </Link>
        ))}
      </View>
    </View>
  );
}

function Categories({
  categories,
  selected,
  onSelect,
}: {
  categories: PostCategory[];
  selected: string | null;
  onSelect: (id: string | null) => void;
}) {
  const t = useTranslations("jobs.board");
  const name = useCategoryName();
  const wash = brandWash(useColor("primary"));
  const chips = [
    { id: null, label: t("allCategories") },
    ...categories.map((category) => ({ id: category.id, label: `${category.emoji} ${name(category)}` })),
  ];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={t("filterLabel")}
      contentContainerClassName="gap-2 px-gutter"
    >
      {chips.map((chip) => {
        const on = chip.id === selected;
        return (
          <Pressable
            key={chip.id ?? "all"}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onSelect(chip.id)}
            className={`min-h-11 justify-center rounded-full border px-4 ${on ? "border-primary bg-card" : "border-muted bg-card active:bg-muted"}`}
            style={on ? wash : undefined}
          >
            <Text className={`text-callout font-medium ${on ? "text-brand-ink" : "text-card-foreground"}`}>{chip.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function PostRow({ post }: { post: PostSummary }) {
  const t = useTranslations("jobs.board");
  const { data: me } = useMe();
  const ago = useElapsed(me?.company.formatLocale ?? "en-NZ", me?.company.timezone ?? "UTC");
  const name = useCategoryName();
  const muted = useColor("muted-foreground");

  return (
    <Link href={{ pathname: "/posts/[id]", params: { id: post.id } }} asChild>
      <Pressable
        accessibilityRole="button"
        className="gap-2 rounded-xl border border-muted bg-card p-card-pad active:bg-muted"
        style={cardShadow}
      >
        {post.category ? (
          <Badge tone="neutral">
            {post.category.emoji} {name(post.category)}
          </Badge>
        ) : null}
        <Text className="text-headline text-card-foreground">{post.title}</Text>
        {post.excerpt ? (
          <Text className="text-callout text-muted-foreground" numberOfLines={2}>
            {post.excerpt}
          </Text>
        ) : null}
        <View className="flex-row items-center gap-2 pt-1">
          {post.author ? <Avatar person={post.author} size={22} /> : null}
          <Text className="flex-1 text-footnote text-muted-foreground" numberOfLines={1}>
            {personName(post.author, t("someone"))} · {ago(post.publishedAt)}
          </Text>
          {post.fileCount ? <Paperclip size={14} color={muted} accessibilityLabel={String(post.fileCount)} /> : null}
          {post.commentCount ? (
            <View className="flex-row items-center gap-1" accessibilityLabel={t("commentCount", { count: post.commentCount })}>
              <MessageCircle size={14} color={muted} />
              <Text className="text-footnote text-muted-foreground">{post.commentCount}</Text>
            </View>
          ) : null}
        </View>
      </Pressable>
    </Link>
  );
}
