import { createContext, useContext, type ComponentProps } from "react";
import {
  Text as NativeText,
  TextInput as NativeTextInput,
  StyleSheet,
  type StyleProp,
  type TextStyle,
} from "react-native";
import { cssInterop } from "nativewind";
import { fontFor, type FontFace } from "@/lib/fonts";

/**
 * The app's `Text` and `TextInput`: React Native's, drawn in Public Sans.
 *
 * A font loaded at runtime is one file per weight, each its own family, and
 * neither platform picks among them from `fontWeight` — Android fakes a bold
 * from the regular file instead. So the weight a class asks for
 * (`font-semibold`, or a role that carries one, like `text-headline`) is
 * turned into the file that draws it here, and the weight itself goes back to
 * normal so nothing is synthesised on top.
 *
 * Nested text inherits its parent's face unless it says otherwise: a link in
 * a semibold line stays semibold, an `italic` inside it stays semibold too.
 * React Native passes the family down by itself, but not a weight worked out
 * here, so the face travels in a context.
 *
 * Every screen imports these, never React Native's; a lint rule says so.
 */
const Face = createContext<FontFace | null>(null);

function faceOf(style: StyleProp<TextStyle>, inherited: FontFace | null): FontFace {
  const flat = StyleSheet.flatten(style) ?? {};
  return {
    weight: flat.fontWeight ?? inherited?.weight ?? "400",
    italic: flat.fontStyle ? flat.fontStyle === "italic" : (inherited?.italic ?? false),
  };
}

function drawn(face: FontFace): TextStyle {
  return { fontFamily: fontFor(face), fontWeight: "normal", fontStyle: "normal" };
}

export function Text({ style, ...props }: ComponentProps<typeof NativeText>) {
  const face = faceOf(style, useContext(Face));
  return (
    <Face value={face}>
      <NativeText {...props} style={[style, drawn(face)]} />
    </Face>
  );
}

export function TextInput({ style, ...props }: ComponentProps<typeof NativeTextInput>) {
  return <NativeTextInput {...props} style={[style, drawn(faceOf(style, null))]} />;
}

// NativeWind hands these the styles its classes resolve to, as it does React
// Native's own, so the weight is there to be read.
cssInterop(Text, { className: "style" });
cssInterop(TextInput, { className: "style" });
