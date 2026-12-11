import { reviewRequestState } from "../review-request";

/**
 * The review request a person may send by hand. Getting it wrong asks a
 * customer twice, asks one who never said yes, or sends an email asking for a
 * review with nowhere to leave it.
 */

const sentAt = new Date("2026-12-01T03:00:00Z");
const accepted = {
  status: "ACCEPTED" as const,
  emailsSent: [{ kind: "NEW_QUOTE" as const, sentAt }],
};

it("offers it on an accepted quote that hasn't been asked", () => {
  expect(reviewRequestState(accepted, true)).toEqual({ kind: "ready" });
});

it("offers nothing on a quote that wasn't accepted", () => {
  for (const status of ["DRAFT", "SENT", "REJECTED", "EXPIRED"] as const) {
    expect(reviewRequestState({ ...accepted, status }, true)).toBeNull();
  }
});

it("says when it went, whoever sent it, and offers it no more", () => {
  const asked = { ...accepted, emailsSent: [...accepted.emailsSent, { kind: "REVIEW_REQUEST" as const, sentAt }] };
  expect(reviewRequestState(asked, true)).toEqual({ kind: "sent", sentAt });
  expect(reviewRequestState(asked, false)).toEqual({ kind: "sent", sentAt });
});

it("won't send one with nowhere to leave a review", () => {
  expect(reviewRequestState(accepted, false)).toEqual({ kind: "noLinks" });
});
