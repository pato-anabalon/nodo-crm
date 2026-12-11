import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, Paperclip } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { can, requireCompanyContext } from "@/lib/auth/session";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getQuote, quoteCustomerNotice, quoteNumberStartOf } from "@/modules/quotes/service";
import { listCompanyMembers } from "@/modules/team/service";
import { listCompanyDocuments } from "@/modules/documents/service";
import { QuoteForm } from "@/modules/quotes/quote-form";
import { QuoteRecipients } from "@/modules/quotes/quote-recipients";
import { signatureViewBox } from "@/modules/portal/signature";
import {
  AcceptanceFingerprint,
  type FingerprintAcceptance,
} from "@/modules/portal/acceptance-fingerprint";
import {
  addContactRecipientAction,
  addNewRecipientAction,
  makePrimaryRecipientAction,
  removeRecipientAction,
  searchRecipientContactsAction,
} from "@/modules/quotes/recipient-actions";
import { hasActiveCatalogue } from "@/modules/catalogue/service";
import { searchCatalogueAction } from "@/modules/catalogue/actions";
import { searchLeadsAction } from "@/modules/leads/actions";
import { leadOptionLabel } from "@/modules/leads/lead-label";
import { QuoteOwnerSelect } from "@/modules/quotes/quote-owner-select";
import { QuoteActionsBar } from "@/modules/quotes/quote-actions-bar";
import { jobForQuote, quoteHasJob } from "@/modules/jobs/service";
import { startJobAction } from "@/modules/jobs/actions";
import {
  decideQuoteAction,
  prepareAcceptanceEvidenceUploadAction,
  deleteQuoteAttachmentAction,
  reopenQuoteAction,
  resendQuoteAction,
  revokeShareAction,
  sendFollowUpAction,
  sendReviewRequestAction,
  sendQuoteAction,
  updateQuoteAction,
  prepareQuoteAttachmentUploadAction,
  registerQuoteAttachmentAction,
} from "@/modules/quotes/actions";
import { ShareCard } from "@/modules/quotes/share-card";
import { FollowUpCard } from "@/modules/quotes/follow-up-card";
import { nextFollowUp } from "@/modules/quotes/follow-up";
import { ReviewRequestCard } from "@/modules/quotes/review-request-card";
import { reviewRequestState } from "@/modules/quotes/review-request";
import { leaveLinks } from "@/modules/settings/review-platforms";
import { QuoteTabs } from "@/modules/quotes/quote-tabs";
import { joinNames } from "@/modules/quotes/recipients";
import { quoteRanOut } from "@/modules/portal/share";
import { QuoteReuseCard } from "@/modules/quote-templates/quote-actions";
import { defaultValidUntil, isQuoteEditable, QUOTE_STATUS_CLASS } from "@/modules/quotes/constants";
import { canReopen } from "@/modules/quotes/reopen";
import { wallClock } from "@nodo/core/zoned-time";
import { taxIsInTotal } from "@/modules/quotes/totals";
import { HiddenAmount } from "@/modules/quotes/hidden-amount";
import { currencyOptions } from "@nodo/core/intl/options";
import { EmailTemplateKind, MessageAuthor, PricingMode, QuoteStatus } from "@/generated/prisma/enums";
import { Celebrate } from "@/components/celebrate";
import { acceptedKey } from "@/lib/celebrate";
import { QuoteTracking } from "@/modules/quotes/quote-tracking";
import { QuoteLive, QuoteLiveThread } from "@/modules/quotes/quote-live";
import { livePollSeconds } from "@/modules/quotes/live";
import { AttachmentsManager } from "@/modules/quotes/attachments-manager";
import { formatThread } from "@/modules/portal/thread";
import { RichText } from "@/components/rich-text";
import { sendStaffMessageAction } from "@/modules/quotes/actions";
import { isViewingNow } from "@/modules/portal/share";
import { formatDateTime } from "@/lib/format";
import { formatDate, formatMoney, formatQuoteNumber } from "@/lib/format";
import { describeChange, storedChanges, type ChangeFormat, type Words } from "@/modules/quotes/changes-text";
import { getTranslations as getT } from "next-intl/server";

export default async function QuoteDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ id }, { tab }] = await Promise.all([params, searchParams]);
  const ctx = await requireCompanyContext();
  const [t, tCommon] = await Promise.all([
    getTranslations("quotes"),
    getTranslations("common"),
  ]);

  if (!can(ctx, "quotes.read")) notFound();

  const quote = await getQuote(ctx, id);
  if (!quote) notFound();

  const reference = formatQuoteNumber(ctx.company.quotePrefix, quote.number);
  const accepted = quote.status === QuoteStatus.ACCEPTED;
  // The job this quote became, if this person can see it. A job they can't see
  // still exists, so "Start job" isn't offered over the top of it either.
  const [job, hasJob] = accepted
    ? await Promise.all([can(ctx, "jobs.read") ? jobForQuote(ctx, quote.id) : null, quoteHasJob(ctx, quote.id)])
    : [null, false];
  const canStartJob = accepted && !hasJob && can(ctx, "jobs.create");
  // The currency comes from the quote, not the company: it's the copy frozen on issue.
  const money = (value: number) => formatMoney(value, quote.currency, ctx.company.formatLocale);
  const editable = isQuoteEditable(quote.status) && can(ctx, "quotes.update");

  // Handing the quote to somebody else is for whoever sees every quote; it is
  // the same rule the server enforces on save.
  const owners =
    editable && can(ctx, "quotes.read.all")
      ? (await listCompanyMembers(ctx)).map((member) => ({ id: member.userId, name: member.name }))
      : undefined;
  const canSeeAmounts = can(ctx, "quotes.read.amounts");
  // Stands in for a raw figure wherever `quotes.read.amounts` says not to show
  // one — used throughout the read-only detail below. The edit form is a
  // separate component and untouched: typing a price *is* seeing it, so the
  // permission has nothing to add there.
  const maskedMoney = (value: number): React.ReactNode =>
    canSeeAmounts ? money(value) : <HiddenAmount />;

  const sendAction = sendQuoteAction.bind(null, quote.id);
  const decideAction = decideQuoteAction.bind(null, quote.id);
  const updateAction = updateQuoteAction.bind(null, quote.id);
  const resendAction = resendQuoteAction.bind(null, quote.id);
  const revokeAction = revokeShareAction.bind(null, quote.id);

  // Whether a change saved now can be emailed to the customer, for the tick in the save's confirmation.
  const notice = editable && quote.status === QuoteStatus.SENT ? await quoteCustomerNotice(ctx, quote.id) : null;
  const customerNoticeProp = notice
    ? notice.kind === "waiting"
      ? { kind: "waiting" as const, until: formatDateTime(notice.until, ctx.company.formatLocale, ctx.company.timezone) }
      : { kind: notice.kind }
    : undefined;
  const [documents, catalogueAvailable, companyQuoteTypes] = editable
    ? await Promise.all([
        listCompanyDocuments(ctx),
        hasActiveCatalogue(ctx),
        ctx.db.companyQuoteType.findMany({ orderBy: { position: "asc" } }),
      ])
    : [[], false, []];

  // Named because they appear in both arrangements of the first tab, and a
  // copy in each branch is how the two quietly drift apart.
  const reuseCard = <QuoteReuseCard quoteId={quote.id} canEdit={can(ctx, "quotes.create")} />;
  const attachmentUpload = {
    prepare: prepareQuoteAttachmentUploadAction,
    register: registerQuoteAttachmentAction,
  };
  const attachmentsCard = (
    <AttachmentsManager
      quoteId={quote.id}
      attachments={quote.attachments.map((attachment) => ({
        id: attachment.id,
        name: attachment.name,
        url: attachment.url,
        size: attachment.size,
        contentType: attachment.contentType,
      }))}
      canManage={editable}
      formatLocale={ctx.company.formatLocale}
      uploadActions={attachmentUpload}
      deleteAction={deleteQuoteAttachmentAction}
    />
  );

  // Who the quote goes to. Under Details on both views: inside the edit form,
  // and under the customer once the quote can no longer change.
  const recipientsCard =
    editable || quote.recipients.length > 0 ? (
      <QuoteRecipients
        recipients={quote.recipients.map((recipient) => ({
          id: recipient.id,
          name: recipient.name,
          email: recipient.email,
          isPrimary: recipient.isPrimary,
        }))}
        editable={editable}
        search={searchRecipientContactsAction}
        addContact={addContactRecipientAction.bind(null, quote.id)}
        addNew={addNewRecipientAction.bind(null, quote.id)}
        remove={removeRecipientAction.bind(null, quote.id)}
        makePrimary={makePrimaryRecipientAction.bind(null, quote.id)}
      />
    ) : null;

  const ranOut = quoteRanOut(quote);
  // An expired quote the company decides to hold for longer, on the same quote.
  const reopen =
    can(ctx, "quotes.send") && canReopen(quote, await quoteNumberStartOf(ctx))
      ? (() => {
          const now = new Date();
          const day = (instant: Date) => wallClock(instant, ctx.company.timezone).day;
          return {
            onReopen: reopenQuoteAction.bind(null, quote.id),
            defaultDate: day(defaultValidUntil(ctx.company.quoteValidityDays, now)),
            minDate: day(new Date(now.getTime() + 24 * 60 * 60 * 1000)),
            linkOpen: !!quote.share && quote.share.revokedAt === null,
          };
        })()
      : undefined;
  const followUp = can(ctx, "quotes.send") ? nextFollowUp(quote) : null;
  const firstFollowUp = quote.emailsSent.find(
    (email) => email.kind === EmailTemplateKind.FIRST_FOLLOW_UP,
  );
  // Read only for an accepted quote, which is the only one that offers it.
  const reviewRequest =
    can(ctx, "quotes.send") && quote.status === QuoteStatus.ACCEPTED
      ? reviewRequestState(
          quote,
          leaveLinks(
            await ctx.db.reviewLink.findMany({
              select: { source: true, label: true, readUrl: true, leaveUrl: true },
            }),
          ).length > 0,
        )
      : null;
  const locale = await getLocale();
  const recipientNames =
    joinNames(
      quote.recipients.map((recipient) => recipient.name || recipient.email),
      locale,
    ) ||
    quote.clientName ||
    quote.clientEmail ||
    "";

  // The conversation, under the quote's own content on the first tab. It is
  // fed by `QuoteLive`, which only exists once a link has gone out.
  const thread = quote.share ? (
    <QuoteLiveThread
      messages={formatThread(quote.messages, {
        formatLocale: ctx.company.formatLocale,
        timezone: ctx.company.timezone,
        withAuthorNames: true,
      })}
      side={MessageAuthor.STAFF}
      companyName={ctx.company.name}
      action={sendStaffMessageAction.bind(null, quote.id)}
    />
  ) : null;

  /*
   * The first tab: what the quote says. Editable, it is the form, with the
   * attachments and the thread under its fields — outside the `<form>`, since
   * both post forms of their own — and Totals floating beside all of it.
   */
  const quoteTab = editable ? (
    <QuoteForm
      quoteId={quote.id}
      hasCatalogue={catalogueAvailable}
      searchLeads={searchLeadsAction}
      searchCatalogue={searchCatalogueAction}
      uploadAttachment={attachmentUpload}
      deleteAttachment={deleteQuoteAttachmentAction}
      action={updateAction}
      status={quote.status}
      customerNotice={customerNoticeProp}
      documents={documents.map((doc) => ({ id: doc.id, name: doc.name }))}
      quoteTypes={companyQuoteTypes.map((type) => type.label)}
      currency={ctx.company.currency}
      currencies={currencyOptions(locale)}
      formatLocale={ctx.company.formatLocale}
      taxDisplayMode={ctx.company.taxDisplayMode}
      taxLabel={t(`taxType.${quote.taxType}`)}
      submitLabel={tCommon("saveChanges")}
      afterDetails={recipientsCard}
      after={
        <>
          {attachmentsCard}
          {thread}
        </>
      }
      defaults={{
        title: quote.title,
        quoteType: quote.quoteType,
        projectAddress: quote.projectAddress,
        scope: quote.scope,
        pricingMode: quote.pricingMode,
        sections: quote.sections.map((section) => ({
          id: section.id,
          title: section.title,
          body: section.body ?? "",
          amount: String(Number(section.amount)),
          discountType: section.discountType,
          discountValue: String(Number(section.discountValue)),
          kind: section.kind,
          attachments: section.attachments.map((attachment) => ({
            id: attachment.id,
            name: attachment.name,
            url: attachment.url,
            size: attachment.size,
            contentType: attachment.contentType,
          })),
          selectedByDefault: section.selectedByDefault,
        })),
        intro: quote.intro,
        exclusions: quote.exclusions,
        leadId: quote.leadId,
        leadTitle: quote.lead ? leadOptionLabel(quote.lead) : null,
        termsDocumentId: quote.termsDocumentId,
        taxRate: Number(quote.taxRate),
        taxDisplayMode: quote.taxDisplayMode,
        currency: quote.currency,
        // The raw typed input, not `quote.discount` (the computed, frozen
        // amount) — the same distinction `duplicateQuote` already draws,
        // and necessary here for the same reason: a `PERCENT` discount
        // would otherwise show its dollar amount in a field expecting a
        // percentage the next time the quote is opened.
        discount: Number(quote.discountValue),
        discountType: quote.discountType,
        optionalDiscountThreshold: quote.optionalDiscountThreshold,
        optionalDiscountType: quote.optionalDiscountType,
        optionalDiscountValue:
          quote.optionalDiscountValue === null ? null : Number(quote.optionalDiscountValue),
        validUntil: quote.validUntil?.toISOString().slice(0, 10) ?? null,
        notes: quote.notes,
        terms: quote.terms,
        items: quote.items.map((item) => ({
          description: item.description,
          quantity: String(Number(item.quantity)),
          unitPrice: String(Number(item.unitPrice)),
          discount: String(Number(item.discount)),
        })),
      }}
    />
  ) : (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="min-w-0 space-y-6 lg:col-span-2">
        {quote.clientCompanyName ||
        quote.clientName ||
        quote.clientEmail ||
        quote.clientPhone ||
        quote.lead ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("columns.customer")}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-end gap-x-8 gap-y-3 text-sm">
              {quote.clientCompanyName ? (
                <ClientField label={t("form.customerCompany")} value={quote.clientCompanyName} />
              ) : null}
              {quote.clientName ? (
                <ClientField label={t("form.customerName")} value={quote.clientName} />
              ) : null}
              {quote.clientEmail ? (
                <ClientField label={t("form.customerEmail")} value={quote.clientEmail} />
              ) : null}
              {quote.clientPhone ? (
                <ClientField label={t("form.customerPhone")} value={quote.clientPhone} />
              ) : null}
              {quote.lead ? (
                <Button asChild variant="outline" size="sm">
                  <Link href={`/leads/${quote.lead.id}`}>{t("form.viewLead")}</Link>
                </Button>
              ) : null}
            </CardContent>
          </Card>
        ) : null}

        {recipientsCard}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("detail")}</CardTitle>
          </CardHeader>

          {quote.pricingMode === PricingMode.SECTIONS ? (
            <CardContent className="space-y-5">
              {quote.sections.map((section) => (
                <div key={section.id} className="space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <h3 className="font-semibold">{section.title}</h3>
                    <span className="tabular-nums">{maskedMoney(Number(section.amount))}</span>
                  </div>
                  <RichText className="text-sm text-muted-foreground" html={section.body} />
                </div>
              ))}
            </CardContent>
          ) : (
            <CardContent className="p-0">
              <Table cards>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("columns.description")}</TableHead>
                    <TableHead className="text-right">{t("columns.quantity")}</TableHead>
                    <TableHead className="text-right">{t("columns.unitPrice")}</TableHead>
                    <TableHead className="text-right">{t("columns.discount")}</TableHead>
                    <TableHead className="text-right">{t("columns.total")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {quote.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell primary>{item.description}</TableCell>
                      <TableCell label={t("columns.quantity")} className="text-right tabular-nums">{Number(item.quantity)}</TableCell>
                      <TableCell label={t("columns.unitPrice")} className="text-right tabular-nums">{maskedMoney(Number(item.unitPrice))}</TableCell>
                      <TableCell label={t("columns.discount")} className="text-right tabular-nums">{Number(item.discount)}%</TableCell>
                      <TableCell label={t("columns.total")} className="text-right font-medium tabular-nums">{maskedMoney(Number(item.total))}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          )}
        </Card>

        {quote.notes || quote.exclusions || quote.terms || quote.termsDocument ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("form.notesSection")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              {quote.notes ? (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    {t("form.notes")}
                  </h3>
                  <RichText html={quote.notes} />
                </div>
              ) : null}

              {quote.terms ? (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    {t("form.terms")}
                  </h3>
                  <RichText className="text-muted-foreground" html={quote.terms} />
                </div>
              ) : null}

              {quote.termsDocument ? (
                <Button asChild variant="outline" size="sm">
                  <a href={quote.termsDocument.url} target="_blank" rel="noopener noreferrer">
                    <FileText className="size-4" />
                    {quote.termsDocument.name}
                  </a>
                </Button>
              ) : null}

              {quote.exclusions ? (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    {t("form.exclusions")}
                  </h3>
                  <RichText className="text-muted-foreground" html={quote.exclusions} />
                </div>
              ) : null}
            </CardContent>
          </Card>
        ) : null}

        {attachmentsCard}
        {thread}
      </div>

      <div>
        <Card className="lg:sticky lg:top-6">
          <CardHeader>
            <CardTitle className="text-base">{t("form.totals")}</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-1.5 text-sm">
              <Row label={t("form.subtotal")} value={maskedMoney(Number(quote.subtotal))} />
              <Row
                label={t("form.discount")}
                value={canSeeAmounts ? `− ${money(Number(quote.discount))}` : <HiddenAmount />}
              />
              {taxIsInTotal(quote.taxDisplayMode) ? (
                <Row
                  label={`${t(`taxType.${quote.taxType}`)} (${Number(quote.taxRate)}%)`}
                  value={maskedMoney(Number(quote.taxAmount))}
                />
              ) : null}
              <div className="flex items-center justify-between border-t pt-2 text-base font-semibold">
                <dt>{t("form.total")}</dt>
                <dd className="tabular-nums">{maskedMoney(Number(quote.total))}</dd>
              </div>
            </dl>

            {quote.validUntil ? (
              <p className="mt-4 text-xs text-muted-foreground">
                {t("validUntilDate", {
                  date: formatDate(quote.validUntil, ctx.company.formatLocale, ctx.company.timezone),
                })}
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );

  /*
   * The second tab: what has happened to the quote and what can be done about
   * it. Two columns by what a card is for — the left one is state and the
   * things to do with it, the right one the logs, which grow.
   */
  const activityTab = (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
      <div className="min-w-0 space-y-6">
        {quote.share ? (
          <>
            <QuoteTracking formatLocale={ctx.company.formatLocale} timezone={ctx.company.timezone} />

            <ShareCard
              revoked={quote.share.revokedAt !== null}
              ranOut={ranOut}
              previewHref={`/quotes/${quote.id}/preview`}
              canManage={can(ctx, "quotes.send")}
              onResend={async () => {
                "use server";
                return resendAction();
              }}
              onRevoke={async () => {
                "use server";
                return revokeAction();
              }}
            />
          </>
        ) : null}

        {followUp ? (
          <FollowUpCard
            next={followUp}
            firstSent={
              firstFollowUp
                ? formatDateTime(firstFollowUp.sentAt, ctx.company.formatLocale, ctx.company.timezone)
                : null
            }
            recipients={recipientNames}
            onSend={sendFollowUpAction.bind(null, quote.id, followUp)}
          />
        ) : null}

        {reviewRequest ? (
          <ReviewRequestCard
            state={
              reviewRequest.kind === "sent"
                ? {
                    kind: "sent",
                    sentOn: formatDateTime(reviewRequest.sentAt, ctx.company.formatLocale, ctx.company.timezone),
                  }
                : reviewRequest
            }
            recipients={recipientNames}
            onSend={sendReviewRequestAction.bind(null, quote.id)}
          />
        ) : null}

        {reuseCard}
      </div>

      {quote.share || quote.acceptance || quote.emailsSent.length > 0 ? (
        <div className="min-w-0 space-y-6 lg:col-span-2">
          {quote.acceptance ? (
            <AcceptanceCard
              acceptance={quote.acceptance}
              formatLocale={ctx.company.formatLocale}
              timezone={ctx.company.timezone}
            />
          ) : null}

          {quote.share ? (
            <QuoteEvents
              events={quote.events}
              currency={quote.currency}
              formatLocale={ctx.company.formatLocale}
              timezone={ctx.company.timezone}
            />
          ) : null}

          <QuoteEmails
            emails={quote.emailsSent}
            formatLocale={ctx.company.formatLocale}
            timezone={ctx.company.timezone}
          />
        </div>
      ) : null}
    </div>
  );

  const tabs = (
    <QuoteTabs
      initialTab={tab === "activity" ? "activity" : "quote"}
      quote={quoteTab}
      activity={activityTab}
    />
  );

  return (
    <div className="space-y-6">
      {/* The team is never watching when the customer accepts — they find out
          by email and open the quote later. So the celebration is tied to
          reading the news, not to the instant it happened. */}
      {quote.status === QuoteStatus.ACCEPTED ? (
        <Celebrate onceKey={acceptedKey.staff(quote.id)} />
      ) : null}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <Button asChild variant="ghost" size="icon">
            <Link href="/quotes" aria-label={t("backToQuotes")}>
              <ArrowLeft className="size-4" />
            </Link>
          </Button>
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight">{quote.title}</h1>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="font-mono text-xs">{reference}</span>
              <Badge variant="outline" className={QUOTE_STATUS_CLASS[quote.status]}>
                {t(`status.${quote.status}`)}
              </Badge>
              {job?.status === "COMPLETED" ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--status-accepted-text)]">
                  <CheckCircle2 className="size-3.5" />
                  {t("jobCompleted")}
                </span>
              ) : null}
              {quote.lead ? (
                <Link href={`/leads/${quote.lead.id}`} className="hover:underline">
                  · {quote.lead.title}
                </Link>
              ) : null}
            </div>
          </div>
        </div>

        {/* The owner select and the actions share the right-hand side; on a phone
            they stack and span the width. */}
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
          {owners ? <QuoteOwnerSelect ownerId={quote.createdById} owners={owners} /> : null}
          <QuoteActionsBar
            quoteId={quote.id}
            status={quote.status}
            canSend={can(ctx, "quotes.send")}
            canDecide={can(ctx, "quotes.decide")}
            hasLead={!!quote.leadId}
            onSend={async () => {
              "use server";
              return sendAction();
            }}
            onDecide={async (decision, formData) => {
              "use server";
              return decideAction(decision, formData);
            }}
            prepareEvidence={prepareAcceptanceEvidenceUploadAction.bind(null, quote.id)}
            previewHref={`/quotes/${quote.id}/preview`}
            job={job ? { href: `/jobs/${job.id}` } : null}
            onStartJob={canStartJob ? startJobAction.bind(null, quote.id) : undefined}
            reopen={reopen}
          />
        </div>
      </div>

      {/*
        One poll for the whole page once a link has gone out: the tracking
        card, the thread and the tab's "viewing now" dot all read from it,
        instead of each asking on its own every 10s.
      */}
      {quote.share ? (
        <QuoteLive
          quoteId={quote.id}
          initialPresence={{
            shared: true,
            viewingNow: isViewingNow(quote.share),
            openCount: quote.share.openCount,
            lastSeenAt: quote.share.lastSeenAt?.toISOString() ?? null,
          }}
          pollSeconds={livePollSeconds(quote.status, quote.share)}
        >
          {tabs}
        </QuoteLive>
      ) : (
        tabs
      )}
    </div>
  );
}

/** A log of what the customer did with the quote. */
/**
 * What the company has sent this customer about this quote.
 *
 * The same rows that keep the nightly sweep from chasing somebody twice, shown
 * where they answer a question nobody could answer before: has this customer
 * already been followed up, and when. Without it the only way to know was to
 * remember.
 */
async function QuoteEmails({
  emails,
  formatLocale,
  timezone,
}: {
  emails: Array<{ id: string; kind: EmailTemplateKind; sentAt: Date }>;
  formatLocale: string;
  timezone: string;
}) {
  if (emails.length === 0) return null;
  const t = await getT("emailTemplates");

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{t("sentTitle")}</CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="space-y-2 text-sm">
          {emails.map((email) => (
            <li key={email.id} className="flex flex-wrap justify-between gap-2">
              <span>{t(`kinds.${email.kind}.name`)}</span>
              <span className="text-muted-foreground">
                {formatDateTime(email.sentAt, formatLocale, timezone)}
              </span>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

async function QuoteEvents({
  events,
  currency,
  formatLocale,
  timezone,
}: {
  events: Array<{
    id: string;
    type: string;
    createdAt: Date;
    recipientName: string | null;
    userName: string | null;
    reason: string | null;
    acceptReason: string | null;
    reasonNote: string | null;
    files: Array<{ id: string; name: string; url: string }>;
    changes: unknown;
    customerNotifiedAt: Date | null;
  }>;
  currency: string;
  formatLocale: string;
  timezone: string;
}) {
  const t = await getT("quotes.tracking");
  const tReasons = await getT("quotes.declineReasons");
  const tAcceptReasons = await getT("quotes.acceptReasons");
  const tQuotes = await getT("quotes");
  const words: Words = (key, values) => tQuotes(key as never, values as never);
  // A day is a calendar day, not an instant: written as the company writes dates, in no timezone at all.
  const changeFormat: ChangeFormat = {
    money: (amount) => formatMoney(amount, currency, formatLocale),
    date: (day) => formatDate(new Date(`${day}T00:00:00Z`), formatLocale, "UTC"),
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{t("events")}</CardTitle>
      </CardHeader>
      <CardContent>
        {events.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noEvents")}</p>
        ) : (
          <ol className="space-y-2 text-sm">
            {events.map((event) => (
              <li key={event.id} className="flex flex-wrap justify-between gap-2">
                {/* Who did it, when the event knows: with several people on a
                    quote, "opened" alone doesn't say which of them is looking.
                    Events from before then carry no name and read as they did.
                    A decision somebody on the team recorded names them, and a
                    decline says why — with "Other", the note is the reason. */}
                <span>
                  {event.userName
                    ? t(`eventByTeam.${event.type}`, { name: event.userName })
                    : event.recipientName
                      ? t(`eventBy.${event.type}`, { name: event.recipientName })
                      : t(`eventTypes.${event.type}`)}
                  {event.reason || event.acceptReason ? (
                    <>
                      {" · "}
                      {(event.reason ?? event.acceptReason) === "OTHER" && event.reasonNote
                        ? event.reasonNote
                        : event.reason
                          ? tReasons(event.reason)
                          : tAcceptReasons(event.acceptReason!)}
                    </>
                  ) : null}
                  {event.reasonNote && (event.reason ?? event.acceptReason) !== "OTHER" ? (
                    <span className="block text-muted-foreground">{event.reasonNote}</span>
                  ) : null}
                  {/* What a save after sending changed, worded for the team; the customer was told only that it changed. */}
                  {event.type === "UPDATED" || event.type === "REOPENED" ? (
                    <ul className="mt-1 space-y-0.5 text-muted-foreground">
                      {storedChanges(event.changes).map((change, index) => (
                        <li key={index}>{describeChange(change, words, changeFormat)}</li>
                      ))}
                      {event.customerNotifiedAt ? <li className="text-xs">{tQuotes("changes.customerNotified")}</li> : null}
                    </ul>
                  ) : null}
                  {/* The customer's word for an acceptance recorded by hand: the team's eyes only. */}
                  {event.files.length > 0 ? (
                    <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                      {event.files.map((file) => (
                        <a
                          key={file.id}
                          href={file.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex max-w-full items-center gap-1 text-xs underline-offset-2 hover:underline"
                        >
                          <Paperclip className="size-3 shrink-0" />
                          <span className="truncate">{file.name}</span>
                        </a>
                      ))}
                    </span>
                  ) : null}
                </span>
                <time
                  dateTime={event.createdAt.toISOString()}
                  className="text-xs text-muted-foreground tabular-nums"
                >
                  {formatDateTime(event.createdAt, formatLocale, timezone)}
                </time>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

/** The backing for the acceptance: who, what text they accepted, and with what signature. */
async function AcceptanceCard({
  acceptance,
  formatLocale,
  timezone,
}: {
  acceptance: FingerprintAcceptance & {
    acceptedByName: string;
    statementText: string;
    signatureType: string;
    signatureData: string | null;
    additionalComments: string | null;
    orderReference: string | null;
  };
  formatLocale: string;
  timezone: string;
}) {
  const t = await getT("quotes.tracking");

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">
          {t("acceptedBy", { name: acceptance.acceptedByName })}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-xs text-muted-foreground">
          {formatDateTime(acceptance.acceptedAt, formatLocale, timezone)}
          {acceptance.acceptedByEmail ? ` · ${acceptance.acceptedByEmail}` : ""}
          {acceptance.ipAddress ? ` · ${acceptance.ipAddress}` : ""}
        </p>

        <div className="space-y-1">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {t("acceptanceStatement")}
          </p>
          <p className="rounded-md bg-muted/50 p-2 text-xs">{acceptance.statementText}</p>
        </div>

        {acceptance.signatureData && acceptance.signatureType === "DRAWN" ? (
          <svg
            viewBox={signatureViewBox(acceptance.signatureData)}
            preserveAspectRatio="xMinYMid meet"
            className="h-20 w-full"
            role="img"
            aria-label={t("signature")}
          >
            <path
              d={acceptance.signatureData}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              // Framed by its own strokes, so the zoom varies: the line keeps
              // its weight in pixels rather than thickening with it.
              vectorEffect="non-scaling-stroke"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : null}

        {acceptance.signatureData && acceptance.signatureType === "TYPED" ? (
          <p className="font-serif text-xl italic">{acceptance.signatureData}</p>
        ) : null}

        {acceptance.orderReference ? (
          <p className="text-xs">
            {t("orderReference", { reference: acceptance.orderReference })}
          </p>
        ) : null}

        {acceptance.additionalComments ? (
          <div className="space-y-1">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {t("comments")}
            </p>
            <p className="text-xs whitespace-pre-wrap">{acceptance.additionalComments}</p>
          </div>
        ) : null}

        <AcceptanceFingerprint
          acceptance={acceptance}
          locale={await getLocale()}
          formatLocale={formatLocale}
          timezone={timezone}
        />
      </CardContent>
    </Card>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between text-muted-foreground">
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

function ClientField({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-0.5">
      <p className="text-2xs font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </p>
      <p className="break-words">{value}</p>
    </div>
  );
}
