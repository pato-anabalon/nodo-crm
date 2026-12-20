import { Link, Stack, useLocalSearchParams } from "expo-router";
import { ChevronRight, Ellipsis, ExternalLink, Folder as FolderIcon, FolderInput, FolderPlus, Pencil, Trash2 } from "lucide-react-native";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Text } from "@/components/text";
import { GridSkeleton } from "@/components/skeleton";
import { useTranslations } from "use-intl";
import { AttachButton, UploadList } from "@/components/attachments";
import { Button } from "@/components/button";
import { useDialog } from "@/components/dialog";
import { FileGrid, useTileSize } from "@/components/files";
import { ErrorText, Failed, HeaderButton, HeaderButtons } from "@/components/screen";
import { Segmented } from "@/components/segmented";
import { useColor } from "@/lib/brand";
import { useErrorText } from "@/lib/errors";
import { canOn, useDocsWrites, useFileUploads, useFolder, useJob, type FileKind } from "@/lib/queries";
import { usePullRefresh } from "@/lib/pull-refresh";
import { useAttachments, type UploadedFile } from "@/lib/uploads";
import type { DocsFile, Folder } from "@/lib/types";
import { cardShadow } from "@/lib/surface";

/**
 * Docs & Files: one folder at a time, each opening as its own screen so the
 * back gesture climbs the tree. Photos, videos and documents added here are
 * filed into the folder on screen as soon as they are up — one timeline line
 * for the batch. At the top, the files can be shown by kind from every
 * folder at once, as on the web.
 *
 * What the web's menus do is here too: a folder made, renamed or deleted, a
 * file renamed, moved or deleted — each offered only where the server's flag
 * says this person may, and every deletion asked first.
 */
export default function FilesScreen() {
  const { id, folder } = useLocalSearchParams<{ id: string; folder?: string }>();
  const folderId = folder || null;
  const t = useTranslations();
  const errorText = useErrorText();
  const job = useJob(id);
  const [kind, setKind] = useState<FileKind | "all">("all");
  const filter = !folderId && kind !== "all" ? kind : null;
  const contents = useFolder(id, folderId, filter);
  const pull = usePullRefresh(() => contents.refetch());
  const tileSize = useTileSize();
  const files = useAttachments(id);
  const register = useFileUploads(id, folderId);
  const docs = useDocsWrites(id);
  const { ask, choose, confirm } = useDialog();
  const spinner = useColor("muted-foreground");
  const canUpload = canOn(job.data, "files.create");

  const file = (uploads: UploadedFile[]) => {
    if (uploads.length) register.mutate(uploads, { onSuccess: () => files.drop(uploads) });
  };

  const newFolder = async () => {
    const name = await ask({
      title: t("jobs.files.newFolder"),
      label: t("jobs.files.name"),
      confirmLabel: t("mobile.files.create"),
      cancelLabel: t("mobile.attach.cancel"),
    });
    if (name) docs.createFolder.mutate({ name, parentId: folderId });
  };

  const folderOptions = async (target: Folder) => {
    const picked = await choose({
      title: target.name,
      options: [
        ...(target.canUpdate ? [{ value: "rename" as const, label: t("jobs.files.rename"), icon: Pencil }] : []),
        ...(target.canDelete ? [{ value: "delete" as const, label: t("jobs.files.delete"), icon: Trash2, destructive: true }] : []),
      ],
      cancelLabel: t("mobile.attach.cancel"),
    });
    if (picked === "rename") {
      const name = await ask({
        title: t("jobs.files.rename"),
        label: t("jobs.files.name"),
        initial: target.name,
        confirmLabel: t("common.save"),
        cancelLabel: t("mobile.attach.cancel"),
      });
      if (name && name !== target.name) docs.renameFolder.mutate({ id: target.id, name });
    }
    if (picked === "delete") {
      const yes = await confirm({
        title: t("jobs.files.deleteFolderTitle", { name: target.name }),
        body: t("jobs.files.deleteFolderBody", {
          contents: t("jobs.files.contents", { files: target.fileCount, folders: target.folderCount }),
        }),
        confirmLabel: t("jobs.files.delete"),
        cancelLabel: t("mobile.attach.cancel"),
        destructive: true,
      });
      if (yes) docs.deleteFolder.mutate(target.id);
    }
  };

  const fileOptions = async (target: DocsFile) => {
    const paths = contents.data?.paths ?? [];
    const picked = await choose({
      title: target.name,
      options: [
        { value: "open" as const, label: t("mobile.job.open"), icon: ExternalLink },
        ...(target.canUpdate ? [{ value: "rename" as const, label: t("jobs.files.rename"), icon: Pencil }] : []),
        // Somewhere to move it: the top, or a folder it isn't already in.
        ...(target.canUpdate && (paths.length > 0 || target.folderId)
          ? [{ value: "move" as const, label: t("jobs.files.move"), icon: FolderInput }]
          : []),
        ...(target.canDelete ? [{ value: "delete" as const, label: t("jobs.files.delete"), icon: Trash2, destructive: true }] : []),
      ],
      cancelLabel: t("mobile.attach.cancel"),
    });
    if (picked === "open") void WebBrowser.openBrowserAsync(target.url);
    if (picked === "rename") {
      const name = await ask({
        title: t("jobs.files.rename"),
        label: t("jobs.files.name"),
        initial: target.name,
        confirmLabel: t("common.save"),
        cancelLabel: t("mobile.attach.cancel"),
      });
      if (name && name !== target.name) docs.updateFile.mutate({ id: target.id, name });
    }
    if (picked === "move") {
      const destination = await choose({
        title: t("jobs.files.moveTo"),
        options: [
          ...(target.folderId ? [{ value: "", label: t("jobs.files.topLevel"), icon: FolderIcon }] : []),
          ...paths.filter((path) => path.id !== target.folderId).map((path) => ({ value: path.id, label: path.path, icon: FolderIcon })),
        ],
        cancelLabel: t("mobile.attach.cancel"),
      });
      if (destination !== null) docs.updateFile.mutate({ id: target.id, folderId: destination || null });
    }
    if (picked === "delete") {
      const yes = await confirm({
        title: t("jobs.files.deleteFileTitle", { name: target.name }),
        body: t("jobs.files.deleteFileBody"),
        confirmLabel: t("jobs.files.delete"),
        cancelLabel: t("mobile.attach.cancel"),
        destructive: true,
      });
      if (yes) docs.deleteFile.mutate(target.id);
    }
  };

  if (contents.isPending || job.isPending) return <GridSkeleton filters={!folderId} />;
  if (!contents.data) return <Failed text={errorText(contents.error)} retry={() => contents.refetch()} retryLabel={t("mobile.retry")} />;

  const { trail, folders, files: stored } = contents.data;
  const empty = folders.length === 0 && stored.length === 0;
  // Filed but not registered: the upload worked and the filing didn't, so it can be tried again on its own.
  const unfiled = !files.busy && !register.isPending && register.isError ? files.ready : [];
  const failed = [docs.createFolder, docs.renameFolder, docs.deleteFolder, docs.updateFile, docs.deleteFile].find((write) => write.error);

  return (
    <>
      <Stack.Screen
        options={{
          title: trail.at(-1)?.name ?? t("jobs.files.title"),
          headerRight: canUpload
            ? () => (
                <HeaderButtons>
                  <HeaderButton icon={FolderPlus} label={t("jobs.files.newFolder")} onPress={() => void newFolder()} />
                  <AttachButton onPicked={(assets) => void files.add(assets).then(file)} disabled={register.isPending} />
                </HeaderButtons>
              )
            : undefined,
        }}
      />
      <ScrollView
        contentContainerClassName="gap-section px-gutter pb-section pt-stack"
        refreshControl={<RefreshControl {...pull} tintColor={spinner} />}
      >
        {!folderId ? (
          <Segmented
            value={kind}
            onChange={setKind}
            options={[
              { value: "all", label: t("jobs.files.filter.all") },
              { value: "images", label: t("jobs.files.filter.images") },
              { value: "videos", label: t("jobs.files.filter.videos") },
              { value: "documents", label: t("jobs.files.filter.documents") },
            ]}
          />
        ) : null}

        <UploadList
          items={files.items}
          filing={register.isPending}
          onRemove={files.remove}
          onRetry={(key) => void files.retry(key).then((upload) => upload && file([upload]))}
        >
          {/* Up, but not filed: the filing is tried again on its own, without sending the bytes again. */}
          {register.error ? <ErrorText>{errorText(register.error)}</ErrorText> : null}
          {unfiled.length ? <Button label={t("jobs.files.retry")} variant="secondary" onPress={() => file(unfiled)} /> : null}
        </UploadList>

        <ErrorText>{failed?.error ? errorText(failed.error) : null}</ErrorText>

        {folders.length ? (
          <View className="overflow-hidden rounded-xl border border-muted bg-card" style={cardShadow}>
            {folders.map((child, index) => (
              <FolderRow key={child.id} jobId={id} folder={child} first={index === 0} onOptions={() => void folderOptions(child)} />
            ))}
          </View>
        ) : null}

        {stored.length ? (
          <FileGrid
            files={stored}
            size={tileSize}
            onOptions={(target) => void fileOptions(target)}
            optionsLabel={(target) => t("mobile.files.options", { name: target.name })}
          />
        ) : null}
        {empty && !files.items.length ? (
          <Text className="text-center text-callout text-muted-foreground">{t(filter ? "jobs.files.emptyFiltered" : "jobs.files.empty")}</Text>
        ) : null}
      </ScrollView>
    </>
  );
}

function FolderRow({ jobId, folder, first, onOptions }: { jobId: string; folder: Folder; first: boolean; onOptions: () => void }) {
  const t = useTranslations();
  const icon = useColor("brand-ink");
  const muted = useColor("muted-foreground");
  const counts = [
    folder.fileCount ? t("jobs.files.count", { count: folder.fileCount }) : null,
    folder.folderCount ? t("jobs.files.folderCount", { count: folder.folderCount }) : null,
  ].filter(Boolean);

  return (
    <View className={`flex-row items-center ${first ? "" : "border-t border-border"}`}>
      {/* Pushed, not navigated: the same route with another folder would otherwise
          replace this screen, and back would leave Docs instead of climbing a level. */}
      <Link push href={{ pathname: "/jobs/[id]/files", params: { id: jobId, folder: folder.id } }} asChild>
        <Pressable accessibilityRole="button" className="min-h-16 flex-1 flex-row items-center gap-3 py-3 pl-card-pad active:bg-muted">
          <FolderIcon size={22} color={icon} />
          <View className="flex-1 gap-0.5">
            <Text className="text-headline text-card-foreground">{folder.name}</Text>
            <Text className="text-footnote text-muted-foreground">{counts.length ? counts.join(" · ") : t("jobs.files.empty")}</Text>
          </View>
          {folder.canUpdate || folder.canDelete ? null : <ChevronRight size={20} color={muted} />}
        </Pressable>
      </Link>
      {folder.canUpdate || folder.canDelete ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("mobile.files.options", { name: folder.name })}
          onPress={onOptions}
          className="min-h-16 w-14 items-center justify-center active:bg-muted"
        >
          <Ellipsis size={20} color={muted} />
        </Pressable>
      ) : (
        <View className="w-3" />
      )}
    </View>
  );
}
