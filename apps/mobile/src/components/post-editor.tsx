import {
  CoreBridge,
  PlaceholderBridge,
  RichText,
  TenTapStartKit,
  useBridgeState,
  useEditorBridge,
  type EditorBridge,
  type EditorBridgeOptions,
} from "@10play/tentap-editor";
import { HIGHLIGHT_COLORS, TEXT_COLORS } from "@nodo/core/rich-text-palette";
import {
  Bold,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  Link,
  List,
  ListOrdered,
  Palette,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
  Unlink,
  type LucideIcon,
} from "lucide-react-native";
import { useEffect, useRef, type ComponentRef } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useTranslations } from "use-intl";
import { useColor } from "@/lib/brand";
import { useDialog } from "./dialog";
import { useReveal } from "./form-scroll";
import { Text } from "./text";

/**
 * The Message Board's editor on the phone: Tiptap, as on the web, inside a
 * WebView (TenTap), so what is written is the same HTML the web writes and
 * the server sanitises with the board's `full` profile.
 *
 * The toolbar offers what that profile keeps and a thumb can use — marks,
 * the two headings, lists, a quote, a link, and colour and highlight from the
 * one palette the sanitiser lets through (`@nodo/core/rich-text-palette`).
 * Tables and alignment stay on the web; a post that has them isn't opened in
 * here at all (`webOnly`), so saving from the phone can't drop them.
 */

/** Formatting only the web's editor can write, which this one would lose. */
export function webOnly(html: string): boolean {
  return /<table|text-align/i.test(html);
}

/** The editor, made once for the form; its HTML is read with `editor.getHTML()` when the form is sent. */
export function usePostEditor(initialContent: string, placeholder: string) {
  const text = useColor("foreground");
  const muted = useColor("muted-foreground");
  const link = useColor("brand-ink");
  const field = useColor("field");
  const rule = useColor("border");

  // Typed as the option it is: inferred from the kit's union, the array is too deep for the compiler.
  const bridgeExtensions: NonNullable<EditorBridgeOptions["bridgeExtensions"]> = [
    ...TenTapStartKit,
    PlaceholderBridge.configureExtension({ placeholder }),
    CoreBridge.configureCSS(`
        * { font-family: -apple-system, Roboto, "Segoe UI", sans-serif; }
        body { background: ${field}; color: ${text}; font-size: 16px; line-height: 1.5; padding: 12px 16px; margin: 0; }
        p { margin: 0 0 8px; }
        h2 { font-size: 20px; line-height: 1.3; margin: 12px 0 6px; }
        h3 { font-size: 17px; line-height: 1.35; margin: 10px 0 4px; }
        ul, ol { padding-left: 22px; margin: 0 0 8px; }
        blockquote { border-left: 3px solid ${rule}; margin: 0 0 8px; padding-left: 12px; color: ${muted}; }
        a { color: ${link}; }
        mark { color: #1f2937; border-radius: 2px; padding: 0 1px; }
        .is-editor-empty:first-child::before { color: ${muted}; content: attr(data-placeholder); float: left; height: 0; pointer-events: none; }
      `),
  ];

  return useEditorBridge({ initialContent, avoidKeyboard: true, bridgeExtensions });
}

const HEIGHT = 260;

/**
 * `full` is the Message Board's; `basic` is the quote's profile, which the
 * scope of work is written in — no second heading, no colour — so the toolbar
 * offers only what that profile keeps.
 */
export function PostEditor({ editor, label, profile = "full" }: { editor: EditorBridge; label: string; profile?: "basic" | "full" }) {
  const t = useTranslations("editor");
  const tMobile = useTranslations("mobile");
  const state = useBridgeState(editor);
  const { ask, choose } = useDialog();
  const reveal = useReveal();
  const field = useColor("field");
  const box = useRef<ComponentRef<typeof View>>(null);

  // Writing in it brings the whole box above the keyboard; inside it, the editor keeps the caret in view.
  useEffect(() => {
    if (state.isFocused) reveal?.(box.current);
  }, [state.isFocused, reveal]);

  const linkTo = async () => {
    if (state.isLinkActive) {
      const picked = await choose({
        title: t("link"),
        options: [
          { value: "edit" as const, label: t("link"), icon: Link },
          { value: "remove" as const, label: t("unlink"), icon: Unlink, destructive: true },
        ],
        cancelLabel: tMobile("attach.cancel"),
      });
      if (picked === "remove") return editor.setLink(null);
      if (picked !== "edit") return;
    }
    const href = await ask({
      title: t("link"),
      label: t("linkPrompt"),
      initial: state.activeLink ?? "https://",
      confirmLabel: t("link"),
      cancelLabel: tMobile("attach.cancel"),
    });
    if (href) editor.setLink(href);
  };

  const colour = async (kind: "text" | "highlight") => {
    const palette = kind === "text" ? TEXT_COLORS : HIGHLIGHT_COLORS;
    const picked = await choose({
      title: t(kind === "text" ? "textColor" : "highlight"),
      options: [
        { value: "none", label: t(kind === "text" ? "noColor" : "noHighlight"), icon: kind === "text" ? Palette : Highlighter },
        ...palette.map((color) => ({ value: color.value, label: t(`colors.${color.key}`), icon: Palette, swatch: color.value })),
      ],
      cancelLabel: tMobile("attach.cancel"),
    });
    if (picked === null) return;
    if (kind === "text") {
      if (picked === "none") editor.unsetColor();
      else editor.setColor(picked);
    } else if (picked === "none") editor.unsetHighlight();
    else editor.setHighlight(picked);
  };

  const all: { icon: LucideIcon; label: string; active?: boolean; disabled?: boolean; full?: boolean; onPress: () => void }[] = [
    { icon: Bold, label: t("bold"), active: state.isBoldActive, onPress: editor.toggleBold },
    { icon: Italic, label: t("italic"), active: state.isItalicActive, onPress: editor.toggleItalic },
    { icon: Underline, label: t("underline"), active: state.isUnderlineActive, onPress: editor.toggleUnderline },
    { icon: Strikethrough, label: t("strike"), active: state.isStrikeActive, onPress: editor.toggleStrike },
    { icon: Heading2, label: t("heading2"), active: state.headingLevel === 2, full: true, onPress: () => editor.toggleHeading(2) },
    { icon: Heading3, label: t("heading3"), active: state.headingLevel === 3, onPress: () => editor.toggleHeading(3) },
    { icon: List, label: t("bulletList"), active: state.isBulletListActive, onPress: editor.toggleBulletList },
    { icon: ListOrdered, label: t("orderedList"), active: state.isOrderedListActive, onPress: editor.toggleOrderedList },
    { icon: Quote, label: t("quote"), active: state.isBlockquoteActive, onPress: editor.toggleBlockquote },
    { icon: Link, label: t("link"), active: state.isLinkActive, onPress: () => void linkTo() },
    { icon: Palette, label: t("textColor"), active: !!state.activeColor, full: true, onPress: () => void colour("text") },
    { icon: Highlighter, label: t("highlight"), active: !!state.activeHighlight, full: true, onPress: () => void colour("highlight") },
    { icon: Undo2, label: t("undo"), disabled: !state.canUndo, onPress: editor.undo },
    { icon: Redo2, label: t("redo"), disabled: !state.canRedo, onPress: editor.redo },
  ];
  const tools = all.filter((tool) => profile === "full" || !tool.full).map(({ full: _full, ...tool }) => tool);

  return (
    <View ref={box} className="gap-1.5">
      <Text className="text-footnote font-medium text-foreground">{label}</Text>
      <View className="overflow-hidden rounded-lg border border-input bg-field">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="always"
          contentContainerClassName="gap-0.5 p-1"
        >
          {tools.map((tool) => (
            <Tool key={tool.label} {...tool} />
          ))}
        </ScrollView>
        <View className="border-t border-input" style={{ height: HEIGHT }}>
          {/* Its own ground from the first frame, so it never flashes white in dark. */}
          <RichText editor={editor} accessibilityLabel={label} style={{ backgroundColor: field }} />
        </View>
      </View>
    </View>
  );
}

function Tool({
  icon: Icon,
  label,
  active,
  disabled,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  active?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const ink = useColor(active ? "primary-foreground" : "foreground");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`size-10 items-center justify-center rounded-md ${active ? "bg-primary" : "active:bg-muted"} ${disabled ? "opacity-40" : ""}`}
    >
      <Icon size={18} color={ink} />
    </Pressable>
  );
}
