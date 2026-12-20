import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData, type QueryKey } from "@tanstack/react-query";
import { JOB_UPLOAD_PERMISSIONS } from "@nodo/core/jobs/files";
import { api } from "./api";
import { useAuth } from "./session";
import { markRead } from "./inbox";
import { inOrder, tickInLists, tickTodo } from "./todos";
import { withoutMessage, withPending } from "./chat";
import type { UploadedFile } from "./uploads";
import type {
  ActivityRow,
  Board,
  ChatMessage,
  ChatPage,
  FolderContents,
  Inbox,
  JobDetail,
  JobList,
  Me,
  Post,
  Person,
  Schedule,
  Scope,
  EventDetail,
  TodoDetail,
  TodoList,
  TodoListDetail,
} from "./types";
import type { ClockOverview, EntriesPage } from "./clock";

/**
 * Every query is keyed by the company first, so switching company can't show
 * the previous one's jobs, and `/me` — the brand, the language, the
 * permissions — is cached like anything else and the app opens branded
 * without waiting for the network.
 */

export function useMe() {
  const auth = useAuth();
  return useQuery({ queryKey: [auth.company, "me"], queryFn: ({ signal }) => api<Me>("/me", { auth, signal }) });
}

export function can(me: Me | undefined, permission: string): boolean {
  return me?.permissions.includes(permission) ?? false;
}

export function useJobs(show: "active" | "done") {
  const auth = useAuth();
  return useQuery({
    queryKey: [auth.company, "jobs", show],
    queryFn: ({ signal }) => api<JobList>(`/jobs?show=${show}`, { auth, signal }),
  });
}

export function useInbox() {
  const auth = useAuth();
  return useQuery({
    queryKey: [auth.company, "notifications"],
    queryFn: ({ signal }) => api<Inbox>("/notifications", { auth, signal }),
    // The bell is the one thing worth asking for while the app sits open.
    refetchInterval: 60 * 1000,
  });
}

export function useMarkRead() {
  const auth = useAuth();
  const client = useQueryClient();
  const key = [auth.company, "notifications"];

  return useMutation({
    meta: { quiet: true },
    mutationFn: (id: string | "all") =>
      api(id === "all" ? "/notifications/read-all" : `/notifications/${id}/read`, { method: "POST", auth }),
    // The dot goes the moment it's pressed; the server's answer only confirms it.
    onMutate: async (id) => {
      await client.cancelQueries({ queryKey: key });
      const before = client.getQueryData<Inbox>(key);
      if (before) client.setQueryData<Inbox>(key, markRead(before, id));
      return { before };
    },
    onError: (_error, _id, context) => context?.before && client.setQueryData(key, context.before),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}

export type NotificationPrefs = { groups: { group: "jobs" | "clock" | "sales"; kinds: { kind: string; enabled: boolean }[] }[] };

/** This person's notice switches in this company, only the groups their profile reaches. */
export function useNotificationPrefs() {
  const auth = useAuth();
  return useQuery({
    queryKey: [auth.company, "notification-prefs"],
    queryFn: ({ signal }) => api<NotificationPrefs>("/notification-preferences", { auth, signal }),
  });
}

/** One switch, flipped at once and put back if the server says no. */
export function useSetNotificationPref() {
  const auth = useAuth();
  const client = useQueryClient();
  const key = [auth.company, "notification-prefs"];

  return useMutation({
    mutationFn: (input: { kind: string; enabled: boolean }) => api("/notification-preferences", { method: "PUT", body: input, auth }),
    onMutate: async ({ kind, enabled }) => {
      await client.cancelQueries({ queryKey: key });
      const before = client.getQueryData<NotificationPrefs>(key);
      if (before) {
        client.setQueryData<NotificationPrefs>(key, {
          groups: before.groups.map((group) => ({
            ...group,
            kinds: group.kinds.map((entry) => (entry.kind === kind ? { ...entry, enabled } : entry)),
          })),
        });
      }
      return { before };
    },
    onError: (_error, _input, context) => context?.before && client.setQueryData(key, context.before),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}

export function useJob(id: string) {
  const auth = useAuth();
  return useQuery({
    queryKey: [auth.company, "job", id],
    queryFn: ({ signal }) => api<JobDetail>(`/jobs/${id}`, { auth, signal }),
    // A screen that learns its job from something else passes "" until it knows.
    enabled: id !== "",
  });
}

/** What may be done on this job — the job's own context, not the profile's in general. */
export function canOn(job: JobDetail | undefined, permission: string): boolean {
  return job?.permissions.includes(permission) ?? false;
}

/** Whether this job hands this person an upload token: any one of the tools that take files will do, as on the server. */
export function canAttach(job: JobDetail | undefined): boolean {
  return JOB_UPLOAD_PERMISSIONS.some((permission) => canOn(job, permission));
}

/**
 * Managing the job itself: its fields, its dates, its status, finishing and
 * reopening it, its people, and whether this person follows it. Everything
 * about the job refetches after — a finished job's permissions change too.
 */
export function useJobWrites(jobId: string) {
  const auth = useAuth();
  const client = useQueryClient();
  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: [auth.company, "job", jobId] }),
      client.invalidateQueries({ queryKey: [auth.company, "jobs"] }),
    ]);
  const update = useMutation({
    meta: { haptic: "success" },
    mutationFn: (values: { name?: string; description?: string | null; address?: string | null; color?: string | null }) =>
      api(`/jobs/${jobId}`, { method: "PATCH", body: values, auth }),
    onSuccess: refresh,
  });
  const dates = useMutation({
    meta: { haptic: "success" },
    mutationFn: (values: { startsOn: string | null; endsOn: string | null }) =>
      api(`/jobs/${jobId}/dates`, { method: "PUT", body: values, auth }),
    onSuccess: refresh,
  });
  const status = useMutation({
    meta: { haptic: "success" },
    mutationFn: (to: "ACTIVE" | "ON_HOLD" | "ARCHIVED") => api(`/jobs/${jobId}/status`, { method: "PUT", body: { status: to }, auth }),
    onSuccess: refresh,
  });
  const finish = useMutation({
    meta: { haptic: "success" },
    mutationFn: () => api(`/jobs/${jobId}/finish`, { method: "POST", auth }),
    onSuccess: refresh,
  });
  const reopen = useMutation({
    meta: { haptic: "success" },
    mutationFn: () => api(`/jobs/${jobId}/reopen`, { method: "POST", auth }),
    onSuccess: refresh,
  });
  const addPeople = useMutation({
    meta: { haptic: "success" },
    mutationFn: (userIds: string[]) => api(`/jobs/${jobId}/members`, { method: "POST", body: { userIds }, auth }),
    onSuccess: refresh,
  });
  const removePerson = useMutation({
    meta: { haptic: "tap" },
    mutationFn: (userId: string) => api(`/jobs/${jobId}/members/${userId}`, { method: "DELETE", auth }),
    onSuccess: refresh,
  });
  const follow = useMutation({
    meta: { haptic: "tap" },
    mutationFn: (following: boolean) => api(`/jobs/${jobId}/following`, { method: "PUT", body: { following }, auth }),
    onSuccess: refresh,
  });
  return { update, dates, status, finish, reopen, addPeople, removePerson, follow };
}

/** Who in the company could be put on the job. */
export function useMemberCandidates(jobId: string) {
  const auth = useAuth();
  return useQuery({
    queryKey: [auth.company, "job", jobId, "candidates"],
    queryFn: ({ signal }) => api<{ people: (Person & { trades: string[] })[] }>(`/jobs/${jobId}/members`, { auth, signal }),
  });
}

export function useActivity(jobId: string) {
  const auth = useAuth();
  return useQuery({
    queryKey: [auth.company, "job", jobId, "activity"],
    queryFn: ({ signal }) => api<{ activity: ActivityRow[] }>(`/jobs/${jobId}/activity`, { auth, signal }),
  });
}

export function useTodoLists(jobId: string) {
  const auth = useAuth();
  return useQuery({
    queryKey: [auth.company, "job", jobId, "todos"],
    queryFn: ({ signal }) => api<{ lists: TodoList[] }>(`/jobs/${jobId}/todos`, { auth, signal }),
    enabled: jobId !== "",
  });
}

export function useTodo(id: string) {
  const auth = useAuth();
  return useQuery({
    queryKey: [auth.company, "todo", id],
    queryFn: ({ signal }) => api<{ todo: TodoDetail }>(`/todos/${id}`, { auth, signal }),
  });
}

/**
 * Ticking off. The box answers the moment it's pressed, here and on the list
 * the to-do sits in; the server is sent the state wanted, so a retry after a
 * dropped connection can't undo the first press. Refused, it goes back.
 */
export function useSetDone(jobId: string) {
  const auth = useAuth();
  const client = useQueryClient();
  const listsKey = [auth.company, "job", jobId, "todos"];
  const todoKey = (id: string) => [auth.company, "todo", id];
  const listPrefix = [auth.company, "todo-list"];

  return useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) =>
      api<{ done: boolean; changed: boolean }>(`/todos/${id}/completion`, { method: "PUT", body: { done }, auth }),
    onMutate: async ({ id, done }) => {
      await Promise.all([client.cancelQueries({ queryKey: listsKey }), client.cancelQueries({ queryKey: todoKey(id) })]);
      const lists = client.getQueryData<{ lists: TodoList[] }>(listsKey);
      const todo = client.getQueryData<{ todo: TodoDetail }>(todoKey(id));
      if (lists) client.setQueryData(listsKey, { lists: tickInLists(lists.lists, id, done) });
      if (todo) client.setQueryData(todoKey(id), { todo: tickTodo(todo.todo, done) });
      // The list's own screen moves too, whichever list it is.
      const details = client.getQueriesData<{ list: TodoListDetail }>({ queryKey: listPrefix });
      for (const [key, value] of details) {
        if (value) client.setQueryData(key, { list: tickInLists([value.list], id, done)[0] });
      }
      return { lists, todo, details };
    },
    onError: (_error, { id }, context) => {
      if (context?.lists) client.setQueryData(listsKey, context.lists);
      if (context?.todo) client.setQueryData(todoKey(id), context.todo);
      for (const [key, value] of context?.details ?? []) client.setQueryData(key, value);
    },
    onSettled: (_data, _error, { id }) =>
      Promise.all([
        client.invalidateQueries({ queryKey: listsKey }),
        client.invalidateQueries({ queryKey: todoKey(id) }),
        client.invalidateQueries({ queryKey: listPrefix }),
        client.invalidateQueries({ queryKey: [auth.company, "job", jobId, "activity"] }),
      ]),
  });
}

export type TodoInput = {
  title?: string;
  notes?: string;
  startsOn?: string | null;
  dueOn?: string | null;
  assigneeIds?: string[];
  /** Uploaded beforehand, added to what it carries. */
  uploads?: UploadedFile[];
  /** Files already on it, taken off. */
  removeFileIds?: string[];
};

/** A new to-do at the bottom of a list, or the fields of one that changed — only those are sent. */
export function useSaveTodo(jobId: string) {
  const auth = useAuth();
  const client = useQueryClient();

  return useMutation({
    meta: { haptic: "success" },
    mutationFn: (input: { listId: string; todoId?: undefined; values: TodoInput } | { todoId: string; values: TodoInput }) =>
      "listId" in input
        ? api<{ id: string }>(`/todo-lists/${input.listId}/todos`, { method: "POST", body: input.values, auth })
        : api<{ id: string }>(`/todos/${input.todoId}`, { method: "PATCH", body: input.values, auth }),
    onSuccess: ({ id }) =>
      Promise.all([
        client.invalidateQueries({ queryKey: [auth.company, "job", jobId] }),
        client.invalidateQueries({ queryKey: [auth.company, "todo", id] }),
        client.invalidateQueries({ queryKey: [auth.company, "todo-list"] }),
      ]),
  });
}

export function useAddTodoComment(todoId: string) {
  const auth = useAuth();
  const client = useQueryClient();

  return useMutation({
    meta: { haptic: "success" },
    mutationFn: (input: { body: string; uploads: UploadedFile[] }) =>
      api<{ id: string }>(`/todos/${todoId}/comments`, { method: "POST", body: input, auth }),
    onSuccess: () => client.invalidateQueries({ queryKey: [auth.company, "todo", todoId] }),
  });
}

/** One list on its own screen. */
export function useTodoListDetail(id: string) {
  const auth = useAuth();
  return useQuery({
    queryKey: [auth.company, "todo-list", id],
    queryFn: ({ signal }) => api<{ list: TodoListDetail }>(`/todo-lists/${id}`, { auth, signal }),
  });
}

export type ListInput = { name?: string; description?: string };

/** A new list at the bottom of the job's, or the fields of one that changed — only those are sent. */
export function useSaveList(jobId: string) {
  const auth = useAuth();
  const client = useQueryClient();

  return useMutation({
    meta: { haptic: "success" },
    mutationFn: (input: { listId?: string; values: ListInput }) =>
      input.listId
        ? api<{ id: string }>(`/todo-lists/${input.listId}`, { method: "PATCH", body: input.values, auth })
        : api<{ id: string }>(`/jobs/${jobId}/todo-lists`, { method: "POST", body: input.values, auth }),
    onSuccess: ({ id }) =>
      Promise.all([
        client.invalidateQueries({ queryKey: [auth.company, "job", jobId] }),
        client.invalidateQueries({ queryKey: [auth.company, "todo-list", id] }),
      ]),
  });
}

/** Deleting a list or a to-do: what's on screen is refetched, and the deleted thing's own screen forgotten. */
export function useDeleteTodoThing(jobId: string, kind: "list" | "todo") {
  const auth = useAuth();
  const client = useQueryClient();

  return useMutation({
    meta: { haptic: "tap" },
    mutationFn: (id: string) => api(kind === "list" ? `/todo-lists/${id}` : `/todos/${id}`, { method: "DELETE", auth }),
    onSuccess: (_data, id) => {
      client.removeQueries({ queryKey: [auth.company, kind === "list" ? "todo-list" : "todo", id] });
      return Promise.all([
        client.invalidateQueries({ queryKey: [auth.company, "job", jobId] }),
        client.invalidateQueries({ queryKey: [auth.company, "todo-list"] }),
      ]);
    },
  });
}

/**
 * A new order, dropped: the job's lists (`listId` null) or one list's open
 * to-dos. It shows at once; refused — somebody else moved things meanwhile —
 * it goes back to what the server has.
 */
export function useReorder(jobId: string, listId: string | null) {
  const auth = useAuth();
  const client = useQueryClient();
  const listsKey = [auth.company, "job", jobId, "todos"];
  const detailKey = [auth.company, "todo-list", listId];

  return useMutation({
    mutationFn: (ids: string[]) =>
      api(listId ? `/todo-lists/${listId}/order` : `/jobs/${jobId}/todo-lists/order`, { method: "PUT", body: { ids }, auth }),
    onMutate: async (ids) => {
      await Promise.all([client.cancelQueries({ queryKey: listsKey }), client.cancelQueries({ queryKey: detailKey })]);
      const lists = client.getQueryData<{ lists: TodoList[] }>(listsKey);
      const detail = client.getQueryData<{ list: TodoListDetail }>(detailKey);
      if (lists) {
        client.setQueryData(listsKey, {
          lists: listId
            ? lists.lists.map((list) => (list.id === listId ? { ...list, open: inOrder(list.open, ids) } : list))
            : inOrder(lists.lists, ids),
        });
      }
      if (listId && detail) client.setQueryData(detailKey, { list: { ...detail.list, open: inOrder(detail.list.open, ids) } });
      return { lists, detail };
    },
    onError: (_error, _ids, context) => {
      if (context?.lists) client.setQueryData(listsKey, context.lists);
      if (context?.detail) client.setQueryData(detailKey, context.detail);
    },
    onSettled: () => Promise.all([client.invalidateQueries({ queryKey: listsKey }), client.invalidateQueries({ queryKey: detailKey })]),
  });
}

export function useAddListComment(listId: string) {
  const auth = useAuth();
  const client = useQueryClient();

  return useMutation({
    meta: { haptic: "success" },
    mutationFn: (input: { body: string; uploads: UploadedFile[] }) =>
      api<{ id: string }>(`/todo-lists/${listId}/comments`, { method: "POST", body: input, auth }),
    onSuccess: () => client.invalidateQueries({ queryKey: [auth.company, "todo-list", listId] }),
  });
}

/**
 * Editing or deleting a comment, wherever it is. `keys` are what shows it —
 * the to-do, the post — refetched once the server has it.
 */
export function useCommentWrites(keys: QueryKey[]) {
  const auth = useAuth();
  const client = useQueryClient();
  const refresh = () => Promise.all(keys.map((key) => client.invalidateQueries({ queryKey: [auth.company, ...key] })));

  const update = useMutation({
    meta: { haptic: "success" },
    mutationFn: ({ id, ...body }: { id: string; body: string; uploads: UploadedFile[] }) =>
      api<{ id: string }>(`/comments/${id}`, { method: "PATCH", body, auth }),
    onSuccess: refresh,
  });
  const remove = useMutation({
    meta: { haptic: "tap" },
    mutationFn: (id: string) => api(`/comments/${id}`, { method: "DELETE", auth }),
    onSuccess: refresh,
  });
  return { update, remove };
}

const chatKey = (company: string | null | undefined, jobId: string) => [company, "job", jobId, "chat"];

/**
 * The chat, newest page first and older pages as the list is scrolled up —
 * the web's feed with `?before=`. It polls while `live` (the screen is in
 * front), the same few seconds the web's tab waits; a socket would need
 * something behind it for two phones to meet across instances.
 */
export function useChat(jobId: string, live: boolean) {
  const auth = useAuth();
  return useInfiniteQuery({
    queryKey: chatKey(auth.company, jobId),
    queryFn: ({ pageParam, signal }) =>
      api<ChatPage>(`/jobs/${jobId}/chat${pageParam ? `?before=${encodeURIComponent(pageParam)}` : ""}`, { auth, signal }),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => (page.hasEarlier ? (page.messages[0]?.id ?? null) : null),
    refetchInterval: live ? 5000 : false,
    staleTime: 0,
  });
}

/**
 * Sending. The message shows at once, faded, and the next poll replaces it
 * with the real one; refused, it comes off and the words go back in the box.
 */
export function useSendChat(jobId: string, me: ChatMessage["author"]) {
  const auth = useAuth();
  const client = useQueryClient();
  const key = chatKey(auth.company, jobId);

  return useMutation({
    mutationFn: (input: { body: string; uploads: UploadedFile[] }) =>
      api<{ id: string }>(`/jobs/${jobId}/chat`, { method: "POST", body: input, auth }),
    onMutate: async ({ body }) => {
      await client.cancelQueries({ queryKey: key });
      const before = client.getQueryData<InfiniteData<ChatPage>>(key);
      if (before) client.setQueryData(key, withPending(before, body, me, new Date()));
      return { before };
    },
    onError: (_error, _input, context) => context?.before && client.setQueryData(key, context.before),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: key }),
        client.invalidateQueries({ queryKey: [auth.company, "job", jobId, "activity"] }),
      ]),
  });
}

/** Deleting goes at once too, and comes back if the server says no. */
export function useDeleteChat(jobId: string) {
  const auth = useAuth();
  const client = useQueryClient();
  const key = chatKey(auth.company, jobId);

  return useMutation({
    meta: { haptic: "tap" },
    mutationFn: (id: string) => api(`/chat/${id}`, { method: "DELETE", auth }),
    onMutate: async (id) => {
      await client.cancelQueries({ queryKey: key });
      const before = client.getQueryData<InfiniteData<ChatPage>>(key);
      if (before) client.setQueryData(key, withoutMessage(before, id));
      return { before };
    },
    onError: (_error, _id, context) => context?.before && client.setQueryData(key, context.before),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}

export type FileKind = "images" | "videos" | "documents";

/** Docs & Files: one folder (the top without one), as the web's page reads it — or every file of one kind. */
export function useFolder(jobId: string, folderId: string | null, kind: FileKind | null = null) {
  const auth = useAuth();
  const query = new URLSearchParams();
  if (folderId) query.set("folder", folderId);
  if (kind) query.set("kind", kind);
  const search = query.toString();
  return useQuery({
    queryKey: [auth.company, "job", jobId, "files", folderId, kind],
    queryFn: ({ signal }) => api<FolderContents>(`/jobs/${jobId}/files${search ? `?${search}` : ""}`, { auth, signal }),
    placeholderData: (previous) => previous,
  });
}

/**
 * What Docs does besides uploading: folders made, renamed and deleted, files
 * renamed, moved and deleted. Every folder on screen is refetched after, as
 * the counts on the folders above change too.
 */
export function useDocsWrites(jobId: string) {
  const auth = useAuth();
  const client = useQueryClient();
  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: [auth.company, "job", jobId, "files"] }),
      client.invalidateQueries({ queryKey: [auth.company, "job", jobId, "activity"] }),
    ]);

  const createFolder = useMutation({
    meta: { haptic: "success" },
    mutationFn: (input: { name: string; parentId: string | null }) =>
      api<{ id: string }>(`/jobs/${jobId}/folders`, { method: "POST", body: input, auth }),
    onSuccess: refresh,
  });
  const renameFolder = useMutation({
    meta: { haptic: "success" },
    mutationFn: ({ id, name }: { id: string; name: string }) => api(`/folders/${id}`, { method: "PATCH", body: { name }, auth }),
    onSuccess: refresh,
  });
  const deleteFolder = useMutation({
    meta: { haptic: "tap" },
    mutationFn: (id: string) => api(`/folders/${id}`, { method: "DELETE", auth }),
    onSuccess: refresh,
  });
  const updateFile = useMutation({
    meta: { haptic: "success" },
    mutationFn: ({ id, ...body }: { id: string; name?: string; folderId?: string | null }) =>
      api(`/files/${id}`, { method: "PATCH", body, auth }),
    onSuccess: refresh,
  });
  const deleteFile = useMutation({
    meta: { haptic: "tap" },
    mutationFn: (id: string) => api(`/files/${id}`, { method: "DELETE", auth }),
    onSuccess: refresh,
  });
  return { createFolder, renameFolder, deleteFolder, updateFile, deleteFile };
}

/** Files already in the store, filed into this folder: one timeline line for the batch. */
export function useFileUploads(jobId: string, folderId: string | null) {
  const auth = useAuth();
  const client = useQueryClient();

  return useMutation({
    meta: { haptic: "success" },
    mutationFn: (uploads: UploadedFile[]) =>
      api<{ count: number }>(`/jobs/${jobId}/files`, { method: "POST", body: { folderId, uploads }, auth }),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: [auth.company, "job", jobId, "files"] }),
        client.invalidateQueries({ queryKey: [auth.company, "job", jobId, "activity"] }),
      ]),
  });
}

/** Four weeks of the schedule from `from`, which the server reads as days on the company's calendar. */
export function useSchedule(jobId: string, from: string, to: string) {
  const auth = useAuth();
  return useQuery({
    queryKey: [auth.company, "job", jobId, "schedule", from, to],
    queryFn: ({ signal }) => api<Schedule>(`/jobs/${jobId}/schedule?from=${from}&to=${to}`, { auth, signal }),
    // The next window is asked for with the last one still showing, so paging doesn't flash empty.
    placeholderData: (previous) => previous,
  });
}

/** The scope of work and its history. */
export function useScope(jobId: string) {
  const auth = useAuth();
  return useQuery({
    queryKey: [auth.company, "job", jobId, "scope"],
    queryFn: ({ signal }) => api<Scope>(`/jobs/${jobId}/scope`, { auth, signal }),
  });
}

/** A line added, changed or taken off; the scope, its history and the timeline refetch after. */
export function useScopeWrites(jobId: string) {
  const auth = useAuth();
  const client = useQueryClient();
  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: [auth.company, "job", jobId, "scope"] }),
      client.invalidateQueries({ queryKey: [auth.company, "job", jobId, "activity"] }),
    ]);

  const save = useMutation({
    meta: { haptic: "success" },
    mutationFn: ({ itemId, ...line }: { itemId?: string; title: string; body?: string }) =>
      itemId
        ? api(`/jobs/${jobId}/scope/${itemId}`, { method: "PATCH", body: line, auth })
        : api(`/jobs/${jobId}/scope`, { method: "POST", body: line, auth }),
    onSuccess: refresh,
  });
  const remove = useMutation({
    meta: { haptic: "tap" },
    mutationFn: (itemId: string) => api(`/jobs/${jobId}/scope/${itemId}`, { method: "DELETE", auth }),
    onSuccess: refresh,
  });
  return { save, remove };
}

export function useEvent(id: string) {
  const auth = useAuth();
  return useQuery({
    queryKey: [auth.company, "event", id],
    queryFn: ({ signal }) => api<{ event: EventDetail }>(`/events/${id}`, { auth, signal }),
  });
}

export type EventInput = {
  title: string;
  notes?: string;
  allDay: boolean;
  startsOn: string;
  endsOn: string | null;
  startTime: string | null;
  endTime: string | null;
  milestone: boolean;
  participantIds: string[];
};

/** A new event, or one saved over; the agenda and the event refetch after. */
export function useSaveEvent(jobId: string) {
  const auth = useAuth();
  const client = useQueryClient();

  return useMutation({
    meta: { haptic: "success" },
    mutationFn: (input: { eventId?: string; values: EventInput }) =>
      input.eventId
        ? api<{ id: string }>(`/events/${input.eventId}`, { method: "PATCH", body: input.values, auth })
        : api<{ id: string }>(`/jobs/${jobId}/events`, { method: "POST", body: input.values, auth }),
    onSuccess: ({ id }) =>
      Promise.all([
        client.invalidateQueries({ queryKey: [auth.company, "job", jobId] }),
        client.invalidateQueries({ queryKey: [auth.company, "event", id] }),
      ]),
  });
}

export function useDeleteEvent(jobId: string) {
  const auth = useAuth();
  const client = useQueryClient();

  return useMutation({
    meta: { haptic: "tap" },
    mutationFn: (id: string) => api(`/events/${id}`, { method: "DELETE", auth }),
    onSuccess: (_data, id) => {
      client.removeQueries({ queryKey: [auth.company, "event", id] });
      return client.invalidateQueries({ queryKey: [auth.company, "job", jobId] });
    },
  });
}

export function useAddEventComment(eventId: string, jobId: string) {
  const auth = useAuth();
  const client = useQueryClient();

  return useMutation({
    meta: { haptic: "success" },
    mutationFn: (input: { body: string; uploads: UploadedFile[] }) =>
      api<{ id: string }>(`/events/${eventId}/comments`, { method: "POST", body: input, auth }),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: [auth.company, "event", eventId] }),
        client.invalidateQueries({ queryKey: [auth.company, "job", jobId, "schedule"] }),
      ]),
  });
}

/** The Message Board's published posts, newest first, narrowed to a category or not. */
/** A job's Message Board, or with `confidential` its confidential board. */
export function useBoard(jobId: string, categoryId: string | null, confidential = false) {
  const auth = useAuth();
  const query = new URLSearchParams();
  if (confidential) query.set("board", "confidential");
  if (categoryId) query.set("category", categoryId);
  const search = query.toString();
  return useQuery({
    queryKey: [auth.company, "job", jobId, confidential ? "confidential" : "board", categoryId],
    queryFn: ({ signal }) => api<Board>(`/jobs/${jobId}/posts${search ? `?${search}` : ""}`, { auth, signal }),
    placeholderData: (previous) => previous,
    // A screen that learns its job from the post passes "" until it knows.
    enabled: jobId !== "",
  });
}

export function usePost(id: string) {
  const auth = useAuth();
  return useQuery({
    queryKey: [auth.company, "post", id],
    queryFn: ({ signal }) => api<{ post: Post }>(`/posts/${id}`, { auth, signal }),
  });
}

export type PostInput = {
  title: string;
  /** Left out, the stored body stays — a post with a table, which the phone can't edit. */
  body?: string;
  categoryId: string | null;
  publish: boolean;
  notify: "followers" | "selected" | "nobody";
  notifyUserIds: string[];
  uploads: UploadedFile[];
  removeFileIds: string[];
};

/** A new post on a board, or one saved over; the board and the post refetch after. */
export function useSavePost(jobId: string, confidential: boolean) {
  const auth = useAuth();
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: { postId?: string; values: PostInput }) =>
      input.postId
        ? api<{ id: string }>(`/posts/${input.postId}`, { method: "PATCH", body: input.values, auth })
        : api<{ id: string }>(`/jobs/${jobId}/posts${confidential ? "?board=confidential" : ""}`, {
            method: "POST",
            body: input.values,
            auth,
          }),
    onSuccess: ({ id }) =>
      Promise.all([
        client.invalidateQueries({ queryKey: [auth.company, "job", jobId] }),
        client.invalidateQueries({ queryKey: [auth.company, "post", id] }),
      ]),
  });
}

export function useDeletePost(jobId: string) {
  const auth = useAuth();
  const client = useQueryClient();

  return useMutation({
    meta: { haptic: "tap" },
    mutationFn: (id: string) => api(`/posts/${id}`, { method: "DELETE", auth }),
    onSuccess: (_data, id) => {
      client.removeQueries({ queryKey: [auth.company, "post", id] });
      return client.invalidateQueries({ queryKey: [auth.company, "job", jobId] });
    },
  });
}

export function useAddPostComment(postId: string, jobId: string) {
  const auth = useAuth();
  const client = useQueryClient();

  return useMutation({
    meta: { haptic: "success" },
    mutationFn: (input: { body: string; uploads: UploadedFile[] }) =>
      api<{ id: string }>(`/posts/${postId}/comments`, { method: "POST", body: input, auth }),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: [auth.company, "post", postId] }),
        client.invalidateQueries({ queryKey: [auth.company, "job", jobId, "board"] }),
      ]),
  });
}

/**
 * The clock: consent, the shift open on the server and the jobs to clock into
 * with where each is. Kept on the phone like everything else, so the circles
 * are there to measure against on a site with no signal.
 */
export function useClock() {
  const auth = useAuth();
  return useQuery({
    queryKey: [auth.company, "timeclock"],
    queryFn: ({ signal }) => api<ClockOverview>("/timeclock", { auth, signal }),
  });
}

/** This person's shifts of the last seven days. */
export function useClockEntries() {
  const auth = useAuth();
  return useQuery({
    queryKey: [auth.company, "timeclock", "entries"],
    queryFn: ({ signal }) => api<EntriesPage>("/timeclock/entries", { auth, signal }),
  });
}

export function useClockConsent() {
  const auth = useAuth();
  const client = useQueryClient();
  return useMutation({
    meta: { haptic: "success" },
    mutationFn: (consent: boolean) => api<{ consentAt: string | null }>("/timeclock/consent", { method: "PUT", auth, body: { consent } }),
    onSuccess: ({ consentAt }) => {
      client.setQueryData<ClockOverview>([auth.company, "timeclock"], (before) => (before ? { ...before, consentAt } : before));
    },
  });
}
