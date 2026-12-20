import { EmailTemplateKind, QuoteStatus } from "@/generated/prisma/enums";

/**
 * What the "Ask for a review" card on an accepted quote can offer.
 *
 * - `ready`: it can go now.
 * - `noLinks`: the company has listed nowhere to *leave* a review, and an
 *   email asking for a favour that doesn't say where wastes the goodwill it
 *   was sent to collect — `sendToCustomer` refuses it for the same reason.
 * - `sent`: it already went, by hand or by the sweep. Once is the ask; a second
 *   one is chasing a customer for a favour.
 *
 * Null on anything that isn't accepted: a review is of work somebody agreed
 * to. Nothing about the link or the thread matters, the same as for the sweep
 * (`shouldAskForReview`) — the email carries no link to the quote, and a
 * customer who accepted and then asked a question is exactly who is worth
 * asking.
 */
export type ReviewRequestState =
  | { kind: "ready" }
  | { kind: "noLinks" }
  | { kind: "sent"; sentAt: Date };

export function reviewRequestState(
  quote: {
    status: QuoteStatus;
    emailsSent: Array<{ kind: EmailTemplateKind; sentAt: Date }>;
  },
  hasLeaveLinks: boolean,
): ReviewRequestState | null {
  if (quote.status !== QuoteStatus.ACCEPTED) return null;

  const sent = quote.emailsSent.find((email) => email.kind === EmailTemplateKind.REVIEW_REQUEST);
  if (sent) return { kind: "sent", sentAt: sent.sentAt };

  return hasLeaveLinks ? { kind: "ready" } : { kind: "noLinks" };
}
