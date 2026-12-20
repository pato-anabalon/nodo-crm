/**
 * Which page numbers a pager shows: the first, the last, the current one with
 * a neighbour either side, and a gap wherever pages are skipped. Seven slots
 * at most, so the row keeps its width as the reader moves through it.
 */
export type PageSlot = number | "gap";

export function pageWindow(page: number, pageCount: number): PageSlot[] {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);

  const current = Math.min(Math.max(page, 1), pageCount);
  // Near either end the window slides rather than shrinking, so there are
  // always five numbers beside the ends.
  const start = Math.max(2, Math.min(current - 1, pageCount - 4));
  const end = Math.min(pageCount - 1, Math.max(current + 1, 5));

  const slots: PageSlot[] = [1];
  if (start > 2) slots.push("gap");
  for (let n = start; n <= end; n++) slots.push(n);
  if (end < pageCount - 1) slots.push("gap");
  slots.push(pageCount);
  return slots;
}
