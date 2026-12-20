import { Stack } from "expo-router";
import { fontFor } from "@/lib/fonts";
import { useTranslations } from "use-intl";
import { useColor } from "@/lib/brand";
import { usePush } from "@/lib/push";

/**
 * Everything inside a company: the tabs, and what opens on top of them — a
 * job, its to-dos, one to-do. Native headers, so the back gesture and the
 * large-title behaviour are the platform's own; forms open as sheets.
 *
 * Titles that don't depend on data are set here rather than by the screen, so
 * they show while it loads; the rest start blank, never as the route's file
 * name, until the screen knows what to call itself.
 */
export default function CompanyLayout() {
  const panel = useColor("panel");
  const foreground = useColor("foreground");
  const tint = useColor("brand-ink");
  const t = useTranslations("jobs");
  const tm = useTranslations("mobile");
  // Here, inside the navigator, so a tapped notice can be opened as soon as it is read.
  usePush(tm("push.channel"));

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: panel },
        headerTintColor: tint,
        headerTitleStyle: { color: foreground, fontFamily: fontFor({ weight: 600, italic: false }) },
        headerShadowVisible: false,
        headerBackButtonDisplayMode: "minimal",
        contentStyle: { backgroundColor: panel },
        title: "",
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="jobs/[id]/board" options={{ title: t("board.title") }} />
      <Stack.Screen name="jobs/[id]/confidential" options={{ title: t("board.confidential.title") }} />
      <Stack.Screen name="jobs/[id]/todos" options={{ title: t("todos.title") }} />
      <Stack.Screen name="jobs/[id]/chat" options={{ title: t("chat.title") }} />
      <Stack.Screen name="jobs/[id]/schedule" options={{ title: t("schedule.title") }} />
      <Stack.Screen name="jobs/[id]/files" options={{ title: t("files.title") }} />
      <Stack.Screen name="posts/[id]/index" options={{ title: t("board.title") }} />
      <Stack.Screen name="todos/[id]/edit" options={{ presentation: "modal", title: t("todos.editTodo") }} />
      <Stack.Screen name="todo-lists/[id]/new" options={{ presentation: "modal", title: t("todos.addTodo") }} />
      <Stack.Screen name="todo-lists/[id]/index" options={{ title: t("todos.title") }} />
      <Stack.Screen name="todo-lists/[id]/edit" options={{ presentation: "modal", title: t("todos.editList") }} />
      <Stack.Screen name="todo-lists/[id]/reorder" options={{ presentation: "modal", title: tm("todos.reorderTodos") }} />
      <Stack.Screen name="notification-settings" options={{ title: tm("notificationPrefs.row") }} />
      <Stack.Screen name="jobs/[id]/scope" options={{ title: t("scope.title") }} />
      <Stack.Screen name="jobs/[id]/people" options={{ title: t("people.title") }} />
      <Stack.Screen name="jobs/[id]/people-add" options={{ presentation: "modal", title: t("people.add") }} />
      <Stack.Screen name="jobs/[id]/edit" options={{ presentation: "modal", title: t("edit") }} />
      <Stack.Screen name="jobs/[id]/dates" options={{ presentation: "modal", title: t("dates") }} />
      <Stack.Screen name="jobs/[id]/scope-lines/new" options={{ presentation: "modal", title: t("scope.add") }} />
      <Stack.Screen name="jobs/[id]/scope-lines/[itemId]" options={{ presentation: "modal", title: t("scope.edit") }} />
      <Stack.Screen name="jobs/[id]/posts/new" options={{ presentation: "modal", title: t("board.newPost") }} />
      <Stack.Screen name="posts/[id]/edit" options={{ presentation: "modal", title: t("board.editPost") }} />
      <Stack.Screen name="events/[id]/index" options={{ title: t("schedule.eventTitle") }} />
      <Stack.Screen name="events/[id]/edit" options={{ presentation: "modal", title: t("schedule.editEvent") }} />
      <Stack.Screen name="jobs/[id]/events/new" options={{ presentation: "modal", title: t("schedule.newEvent") }} />
      <Stack.Screen name="jobs/[id]/todo-lists/new" options={{ presentation: "modal", title: t("todos.newList") }} />
      <Stack.Screen name="jobs/[id]/todo-lists/reorder" options={{ presentation: "modal", title: tm("todos.reorderLists") }} />
    </Stack>
  );
}
