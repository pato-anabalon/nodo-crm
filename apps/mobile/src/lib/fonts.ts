import {
  PublicSans_400Regular,
  PublicSans_400Regular_Italic,
  PublicSans_500Medium,
  PublicSans_600SemiBold,
  PublicSans_700Bold,
} from "@expo-google-fonts/public-sans";

/**
 * Public Sans, the face the web and the PDF are drawn in, as the files the
 * app loads at start (`useFonts` in the root layout). Only the weights the
 * interface uses: regular for text, medium and semibold for what stands out,
 * bold for the figures — and an italic regular for the quiet empty states.
 */
export const FONT_FILES = {
  PublicSans_400Regular,
  PublicSans_400Regular_Italic,
  PublicSans_500Medium,
  PublicSans_600SemiBold,
  PublicSans_700Bold,
};

type FontFile = keyof typeof FONT_FILES;
export type FontFace = { weight: string | number; italic: boolean };

/**
 * The file that draws a weight. Pure, so it can be checked without a phone.
 * A weight between two files takes the nearer one, and anything heavier than
 * bold is bold: those are all the files there are. Italic exists only in
 * regular, so an italic heading stays upright rather than falling back to a
 * thin face.
 */
export function fontFor({ weight, italic }: FontFace): FontFile {
  const numeric = weight === "bold" ? 700 : weight === "normal" ? 400 : Number(weight) || 400;
  if (numeric >= 650) return "PublicSans_700Bold";
  if (numeric >= 550) return "PublicSans_600SemiBold";
  if (numeric >= 450) return "PublicSans_500Medium";
  return italic ? "PublicSans_400Regular_Italic" : "PublicSans_400Regular";
}
