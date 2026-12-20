import { Image } from "expo-image";
import * as WebBrowser from "expo-web-browser";
import { Ellipsis, FileText } from "lucide-react-native";
import { Pressable, useWindowDimensions, View } from "react-native";
import { LAYOUT } from "@nodo/tokens/shape";
import { Text } from "@/components/text";
import { useColor } from "@/lib/brand";
import type { JobFile } from "@/lib/types";

/**
 * Attachments: a photo or a PDF by its thumbnail (the 480px copy — the original
 * is only fetched when opened), anything else by its name. Opening uses the
 * phone's own viewer through an in-app browser, which reads PDFs, Office files
 * and video without the app having to.
 *
 * Given `onOptions`, a file it returns true for carries a ⋯ in its corner —
 * Docs' rename, move and delete — and a long press does the same.
 *
 * Tiles are 96 beside a comment or in a bubble, where the room is the text's;
 * where the grid is the screen — Docs — it is given `size` to fill the width
 * in even columns (`useTileSize`).
 */
export function FileGrid<F extends JobFile>({
  files,
  onOptions,
  optionsLabel,
  size = TILE,
}: {
  files: F[];
  onOptions?: (file: F) => void;
  optionsLabel?: (file: F) => string;
  size?: number;
}) {
  if (files.length === 0) return null;
  return (
    <View className="flex-row flex-wrap gap-2">
      {files.map((file) => (
        <View key={file.id}>
          <FileTile file={file} size={size} onLongPress={onOptions ? () => onOptions(file) : undefined} />
          {onOptions ? <OptionsButton label={optionsLabel?.(file) ?? file.name} onPress={() => onOptions(file)} /> : null}
        </View>
      ))}
    </View>
  );
}

const TILE = 96;
const GAP = 8;

/**
 * A tile's side when the grid spans the screen between the gutters: as many
 * columns as fit at about 110 — three on a phone — sharing the width evenly,
 * so the last column isn't left short of the edge. The Docs skeleton draws
 * with the same number.
 */
export function useTileSize(): number {
  const { width } = useWindowDimensions();
  const room = width - LAYOUT.gutter * 2;
  const columns = Math.max(3, Math.floor((room + GAP) / (110 + GAP)));
  return Math.floor((room - GAP * (columns - 1)) / columns);
}

/** Over the tile's corner, on a scrim, where white always reads. */
function OptionsButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      className="absolute right-1 top-1 size-7 items-center justify-center rounded-full bg-black/60"
    >
      <Ellipsis size={16} color="#ffffff" />
    </Pressable>
  );
}

function FileTile({ file, size, onLongPress }: { file: JobFile; size: number; onLongPress?: () => void }) {
  const icon = useColor("muted-foreground");
  const open = () => void WebBrowser.openBrowserAsync(file.url);

  if (file.thumbnailUrl) {
    return (
      <Pressable
        accessibilityRole="imagebutton"
        accessibilityLabel={file.name}
        onPress={open}
        onLongPress={onLongPress}
        className="active:opacity-80"
      >
        <Image source={file.thumbnailUrl} style={{ width: size, height: size, borderRadius: 10 }} contentFit="cover" />
      </Pressable>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      onPress={open}
      onLongPress={onLongPress}
      className="items-center justify-center gap-1.5 rounded-lg border border-border bg-muted p-2 active:opacity-80"
      style={{ width: size, height: size }}
    >
      <FileText size={22} color={icon} />
      <Text className="text-center text-caption text-foreground" numberOfLines={2}>
        {file.name}
      </Text>
    </Pressable>
  );
}
