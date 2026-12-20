import { z } from "zod";
import { isRichTextEmpty, sanitizeRichText } from "@/lib/rich-text";

/** A line of the scope of work: a title, and a write-up in the quote's own `basic` rich text. */
export const scopeItemSchema = z.object({
  title: z.string().trim().min(1, "validation.required").max(500),
  body: z
    .string()
    .max(100_000)
    .transform((html) => sanitizeRichText(html, "basic"))
    .transform((html) => (isRichTextEmpty(html) ? null : html)),
});

export type ScopeItemInput = z.infer<typeof scopeItemSchema>;
