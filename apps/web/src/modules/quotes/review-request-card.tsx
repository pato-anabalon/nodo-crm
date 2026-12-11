"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ArrowRight, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmButton } from "@/components/confirm-button";
import type { QuoteActionState } from "./actions";

/**
 * Asking the customer for a review now rather than on the sweep's calendar.
 *
 * Only on an accepted quote. Once it has gone it says when and offers no
 * second one; with nowhere to leave a review it says so and points at where
 * the platforms are listed, rather than offering a button that would refuse.
 * It asks first and names who gets it — this lands in a customer's inbox.
 */
export function ReviewRequestCard({
  state,
  recipients,
  onSend,
}: {
  /** `sent` carries its date, already formatted. */
  state: { kind: "ready" } | { kind: "noLinks" } | { kind: "sent"; sentOn: string };
  /** Everybody it goes to, as one phrase ("Ana and Bruno"). */
  recipients: string;
  onSend: () => Promise<QuoteActionState>;
}) {
  const t = useTranslations("quotes.reviewRequest");
  const [pending, startTransition] = useTransition();

  function send() {
    startTransition(async () => {
      const result = await onSend();
      if (result.error) toast.error(result.error);
      else if (result.message) toast.success(result.message);
    });
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{t("title")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <dl className="text-sm">
          <div className="flex flex-wrap justify-between gap-2">
            <dt>{t("status")}</dt>
            <dd className="text-muted-foreground">
              {state.kind === "sent" ? t("sentOn", { date: state.sentOn }) : t("notSent")}
            </dd>
          </div>
        </dl>

        {state.kind === "ready" ? (
          <>
            <ConfirmButton
              trigger={
                <Button size="sm" variant="outline" disabled={pending}>
                  <Star className="size-4" />
                  {pending ? `${t("send")}…` : t("send")}
                </Button>
              }
              title={t("confirmTitle")}
              description={t("confirmBody", { recipients })}
              confirmLabel={t("confirm")}
              confirmVariant="default"
              onConfirm={send}
              disabled={pending}
            />
            <p className="text-xs text-muted-foreground">{t("hint")}</p>
          </>
        ) : null}

        {state.kind === "noLinks" ? (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            {t("noLinks")}
            <Link
              href="/settings/reviews"
              className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-2"
            >
              {t("addLinks")}
              <ArrowRight className="size-3.5" />
            </Link>
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
