import { Link, router, Stack, useLocalSearchParams } from "expo-router";
import { ArrowUpDown, ChevronRight, Plus } from "lucide-react-native";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Text } from "@/components/text";
import { SectionsSkeleton } from "@/components/skeleton";
import { useTranslations } from "use-intl";
import { RichText } from "@/components/rich-text";
import { Button } from "@/components/button";
import { Empty, ErrorText, Failed, HeaderButton, HeaderButtons } from "@/components/screen";
import { TodoRow } from "@/components/todo-row";
import { useColor } from "@/lib/brand";
import { useErrorText } from "@/lib/errors";
import { canOn, useJob, useMe, useSetDone, useTodoLists } from "@/lib/queries";
import { usePullRefresh } from "@/lib/pull-refresh";
import type { TodoList } from "@/lib/types";
import { cardShadow } from "@/lib/surface";

/**
 * A job's lists, each a stage of the work, in the order somebody planned
 * them. Open to-dos first; done ones folded away under a count, latest
 * first. A list's name opens it; making lists and putting them in order are
 * in the header.
 */
export default function Todos() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations();
  const errorText = useErrorText();
  const job = useJob(id);
  const lists = useTodoLists(id);
  const pull = usePullRefresh(() => lists.refetch());
  const setDone = useSetDone(id);
  const { data: me } = useMe();
  const spinner = useColor("muted-foreground");

  const formatLocale = me?.company.formatLocale ?? "en-NZ";
  const canComplete = canOn(job.data, "todos.complete");
  const canCreate = canOn(job.data, "todos.create");
  const canOrder = canOn(job.data, "todos.update") && (lists.data?.lists.length ?? 0) > 1;
  const newList = () => router.push({ pathname: "/jobs/[id]/todo-lists/new", params: { id } });

  return (
    <>
      <Stack.Screen
        options={{
          headerRight:
            canCreate || canOrder
              ? () => (
                  <HeaderButtons>
                    {canOrder ? (
                      <HeaderButton
                        icon={ArrowUpDown}
                        label={t("mobile.todos.reorderLists")}
                        onPress={() => router.push({ pathname: "/jobs/[id]/todo-lists/reorder", params: { id } })}
                      />
                    ) : null}
                    {canCreate ? <HeaderButton icon={Plus} label={t("jobs.todos.newList")} onPress={newList} /> : null}
                  </HeaderButtons>
                )
              : undefined,
        }}
      />
      {lists.isPending || job.isPending ? (
        <SectionsSkeleton />
      ) : !lists.data ? (
        <Failed text={errorText(lists.error)} retry={() => lists.refetch()} retryLabel={t("mobile.retry")} />
      ) : (
        <ScrollView
          contentContainerClassName="grow gap-section px-gutter pb-section pt-stack"
          refreshControl={<RefreshControl {...pull} tintColor={spinner} />}
        >
          {/* A refused tick has gone back by itself; this says why. */}
          <ErrorText>{setDone.error ? errorText(setDone.error) : null}</ErrorText>
          {lists.data.lists.length === 0 ? (
            canCreate ? (
              <View className="flex-1 items-center justify-center gap-stack-loose py-section">
                <Text className="text-center text-callout text-muted-foreground">{t("jobs.todos.emptyCanCreate")}</Text>
                <Button label={t("jobs.todos.newList")} onPress={newList} />
              </View>
            ) : (
              <Empty text={t("jobs.todos.empty")} />
            )
          ) : (
            lists.data.lists.map((list) => (
              <ListCard
                key={list.id}
                list={list}
                jobId={id}
                formatLocale={formatLocale}
                canComplete={canComplete}
                canCreate={canCreate}
                onTick={(todoId, done) => setDone.mutate({ id: todoId, done })}
              />
            ))
          )}
        </ScrollView>
      )}
    </>
  );
}

function ListCard({
  list,
  jobId,
  formatLocale,
  canComplete,
  canCreate,
  onTick,
}: {
  list: TodoList;
  jobId: string;
  formatLocale: string;
  canComplete: boolean;
  canCreate: boolean;
  onTick: (todoId: string, done: boolean) => void;
}) {
  const t = useTranslations("jobs.todos");
  const tb = useTranslations("jobs.board");
  const tm = useTranslations("mobile.todos");
  const [showDone, setShowDone] = useState(false);
  const plus = useColor("brand-ink");
  const chevron = useColor("muted-foreground");
  const total = list.open.length + list.done.length;
  const meta = [total ? t("progress", { done: list.done.length, total }) : null, list.comments ? tb("commentCount", { count: list.comments }) : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <View className="gap-stack">
      <Link href={{ pathname: "/todo-lists/[id]", params: { id: list.id } }} asChild>
        <Pressable accessibilityRole="button" accessibilityLabel={tm("openList", { name: list.name })} className="flex-row items-center gap-2 active:opacity-70">
          <View className="flex-1 gap-0.5">
            <Text accessibilityRole="header" className="text-title-3 text-foreground">
              {list.name}
            </Text>
            {meta ? <Text className="text-footnote text-muted-foreground">{meta}</Text> : null}
          </View>
          <ChevronRight size={20} color={chevron} />
        </Pressable>
      </Link>
      {list.description ? <RichText html={list.description} /> : null}

      <View className="overflow-hidden rounded-xl border border-muted bg-card" style={cardShadow}>
        {list.open.map((todo, index) => (
          <View key={todo.id} className={index ? "border-t border-border" : ""}>
            <TodoRow todo={todo} formatLocale={formatLocale} canComplete={canComplete} onTick={(done) => onTick(todo.id, done)} />
          </View>
        ))}
        {list.open.length === 0 ? (
          <Text className="px-card-pad py-3 text-callout text-muted-foreground">{total ? t("allDone") : tm("noTodos")}</Text>
        ) : null}

        {canCreate ? (
          <Link href={{ pathname: "/todo-lists/[id]/new", params: { id: list.id, jobId } }} asChild>
            <Pressable accessibilityRole="button" className="min-h-12 flex-row items-center gap-2 border-t border-border px-card-pad active:bg-muted">
              <Plus size={20} color={plus} />
              <Text className="text-callout font-medium text-brand-ink">{t("addTodo")}</Text>
            </Pressable>
          </Link>
        ) : null}
      </View>

      {list.done.length ? (
        <Pressable accessibilityRole="button" onPress={() => setShowDone(!showDone)} className="min-h-11 justify-center self-start">
          <Text className="text-callout font-medium text-brand-ink">
            {showDone ? t("hideDone") : t("showDone", { count: list.done.length })}
          </Text>
        </Pressable>
      ) : null}
      {showDone ? (
        <View className="overflow-hidden rounded-xl border border-muted bg-card" style={cardShadow}>
          {list.done.map((todo, index) => (
            <View key={todo.id} className={index ? "border-t border-border" : ""}>
              <TodoRow todo={todo} formatLocale={formatLocale} canComplete={canComplete} onTick={(done) => onTick(todo.id, done)} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
