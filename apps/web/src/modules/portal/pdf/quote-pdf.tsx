import {
  Circle,
  Document,
  Image,
  Link,
  Page,
  Path,
  StyleSheet,
  Svg,
  Text,
  View,
  renderToBuffer,
  type Styles,
} from "@react-pdf/renderer";
import { getTranslations } from "next-intl/server";
import type { Prisma } from "@/generated/prisma/client";
import { PricingMode, QuoteStatus } from "@/generated/prisma/enums";
import type { Locale } from "@/i18n/config";
import {
  formatDate,
  formatDateTime,
  formatMoney,
  formatQuoteNumber,
} from "@/lib/format";
import { hexToOklch, inkOn, oklchToHex } from "@nodo/core/theme/color";
import { initials } from "@/components/company-logo";
import {
  resolveSelectedSectionAmounts,
  type SectionSelectionState,
} from "@/modules/quotes/section-selection";
import {
  calculateQuoteTotals,
  sectionNetAmount,
  taxIsInTotal,
} from "@/modules/quotes/totals";
import {
  companyDocumentSelect,
  quoteDocumentInclude,
} from "@/modules/portal/service";
import { bundleFrom } from "@/modules/quotes/service";
import { FONT_FAMILY } from "@nodo/tokens/typography";
import { ensureFontsRegistered } from "./fonts";
import { readLinks } from "@/modules/settings/review-platforms";
import {
  fingerprintRows,
  type FingerprintTone,
} from "@/modules/portal/fingerprint-rows";
import { signatureViewBox } from "@/modules/portal/signature";
import { quoteRanOut } from "@/modules/portal/share";
import { RichTextPdf } from "./rich-text";

export type PdfCompany = Prisma.CompanyGetPayload<{
  select: typeof companyDocumentSelect;
}>;
export type PdfQuote = Prisma.QuoteGetPayload<{
  include: typeof quoteDocumentInclude;
}>;

const FOREGROUND = "#111827";
// How much of a block has to fit on the page it starts on, or it starts on the
// next one — so a heading never sits alone at the foot of a page with its text
// overleaf. A section asks for more: its title, the price beside it and a few
// lines of the scope, or the box opens on its own heading and reads as empty.
// Reviews too: the grid opens 20pt under the heading and a review is a few
// lines tall.
const MIN_PRESENCE = 60;
const SECTION_MIN_PRESENCE = 140;
const REVIEWS_MIN_PRESENCE = 110;
const MUTED = "#6b7280";
const BORDER = "#e5e7eb";

const styles = StyleSheet.create({
  page: {
    paddingTop: 48,
    paddingBottom: 56,
    paddingHorizontal: 48,
    fontFamily: FONT_FAMILY,
    fontSize: 10,
    lineHeight: 1.4,
    color: FOREGROUND,
    // The "fi"/"fl" pair is one glyph in the font's own ligature table,
    // and PDFKit's text extraction doesn't map it back to two characters —
    // "waterproofing" came back "waterproofng". Off is what keeps every
    // letter its own glyph; it reads identically; it just no longer drops one.
    fontFeatureSettings: { liga: false },
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  logoBox: {
    width: 90,
    height: 90,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.1)",
    borderStyle: "solid",
    borderRadius: 6,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    padding: 8,
  },
  logoImage: { width: "100%", height: "100%", objectFit: "contain" },
  // The PDF's own logo: half the content width, its height following from the
  // image's proportions. `flex-start` keeps the row from stretching it to the
  // height of the dates beside it.
  pdfLogo: { width: "50%", alignSelf: "flex-start", objectFit: "contain" },
  logoInitials: {
    fontSize: 24,
    fontFamily: FONT_FAMILY,
    fontWeight: "bold",
    color: "#ffffff",
  },
  metaColumn: { alignItems: "flex-end" },
  metaBlock: { marginBottom: 8, alignItems: "flex-end" },
  label: {
    fontSize: 8,
    fontFamily: FONT_FAMILY,
    fontWeight: "bold",
    letterSpacing: 0.5,
  },
  value: { fontSize: 10, color: MUTED, marginTop: 1 },
  partyRow: { flexDirection: "row", gap: 16, marginBottom: 20 },
  partyCard: {
    flex: 1,
    borderWidth: 1,
    borderStyle: "solid",
    borderRadius: 10,
    backgroundColor: "#f9fafb",
    padding: 10,
  },
  strong: { fontFamily: FONT_FAMILY, fontWeight: "bold" },
  fieldSpacer: { marginTop: 6 },
  title: {
    fontSize: 20,
    fontFamily: FONT_FAMILY,
    fontWeight: "bold",
    lineHeight: 1.3,
    marginBottom: 12,
  },
  // Padding, not margin, for the space under anything that can run to the foot
  // of a page. React PDF counts a bottom margin as content that has to fit: a
  // block that fits with 10pt to spare and carries a 16pt margin is moved to
  // the next page whole instead of staying — or splitting — where it is.
  introSection: { paddingBottom: 16 },
  sectionBox: {
    flexDirection: "row",
    borderWidth: 1,
    borderStyle: "solid",
    borderRadius: 10,
    overflow: "hidden",
  },
  sectionBoxExcluded: { opacity: 0.5 },
  sectionBody: { flex: 1, padding: 12, color: "#000000" },
  sectionTitle: {
    fontSize: 12,
    fontFamily: FONT_FAMILY,
    fontWeight: "bold",
    marginBottom: 6,
  },
  // Top, not centred as on the web: a section is allowed to run onto the next
  // page, and a price centred on the whole box lands wherever the middle of it
  // happens to fall — often the page after the title it belongs to. Level with
  // the title it always sits beside it.
  sectionPriceCol: {
    width: 110,
    backgroundColor: "#e5e7eb",
    alignItems: "flex-end",
    padding: 12,
  },
  sectionPrice: { fontSize: 12, fontFamily: FONT_FAMILY, fontWeight: "bold" },
  sectionPriceWas: {
    fontSize: 8,
    color: MUTED,
    textDecoration: "line-through",
  },
  sectionTag: {
    fontSize: 7,
    color: MUTED,
    marginTop: 4,
    textTransform: "uppercase",
  },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    borderBottomStyle: "solid",
  },
  itemDescription: { flex: 1, paddingRight: 8 },
  totals: { alignSelf: "flex-end", width: 220, marginTop: 10 },
  totalsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 3,
  },
  totalsLabel: { color: MUTED },
  totalsValue: {},
  grandTotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 4,
    paddingTop: 4,
  },
  grandTotalLabel: { fontFamily: FONT_FAMILY, fontWeight: "bold", fontSize: 11 },
  grandTotalValue: { fontFamily: FONT_FAMILY, fontWeight: "bold", fontSize: 11 },
  block: { marginTop: 18 },
  blockTitle: {
    fontSize: 11,
    fontFamily: FONT_FAMILY,
    fontWeight: "bold",
    marginBottom: 6,
  },
  attachmentsList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 4,
  },
  attachmentChip: {
    fontSize: 9,
    color: "#2563eb",
    borderWidth: 1,
    borderColor: BORDER,
    borderStyle: "solid",
    borderRadius: 6,
    paddingVertical: 3,
    paddingHorizontal: 6,
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: BORDER,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  bannerIcon: { marginRight: 10 },
  reviewsGrid: { flexDirection: "row", flexWrap: "wrap", marginTop: 20 },
  reviewCard: { width: "50%", paddingRight: 16, marginBottom: 14 },
  stars: { flexDirection: "row", marginBottom: 4 },
  star: { marginRight: 2 },
  reviewBody: { color: MUTED, marginBottom: 4 },
  reviewAuthor: { fontStyle: "italic" },
  reviewLinks: { flexDirection: "row", flexWrap: "wrap", marginTop: 6 },
  // Text, not an arrow glyph after it: a symbol outside what the font covers
  // comes out as the wrong one.
  reviewLink: {
    marginRight: 18,
    marginBottom: 4,
    fontWeight: "bold",
    textDecoration: "underline",
  },
  acceptanceCard: {
    borderWidth: 1,
    borderStyle: "solid",
    borderRadius: 10,
    padding: 12,
  },
  statement: {
    marginTop: 2,
    padding: 8,
    borderRadius: 6,
    backgroundColor: "#f9fafb",
    fontSize: 9,
  },
  typedSignature: { fontSize: 20, fontStyle: "italic", marginTop: 2 },
  fingerprintRow: {
    flexDirection: "row",
    paddingVertical: 5,
    borderTopWidth: 1,
    borderTopColor: BORDER,
    borderTopStyle: "solid",
  },
  fingerprintLabel: { width: 130, paddingRight: 8, fontSize: 8, color: MUTED },
  fingerprintValue: { flex: 1 },
  watermark: {
    position: "absolute",
    width: 170,
    opacity: 0.09,
    // Tucked into the bottom-right corner, over the page's own margins rather
    // than inside the content's.
    right: -1,
    bottom: 5,
  },
});

/** The company's colour, as text — the same `inkOn` pipeline `BrandTheme`
 * uses for `--brand-ink` on the web, against a white page (there is no dark
 * mode on paper). React PDF styles take a literal colour, not a CSS variable,
 * so this is resolved once up front rather than referenced by name. */
function brandInk(primaryColor: string): string {
  const oklch = hexToOklch(primaryColor);
  if (!oklch) return primaryColor;
  return oklchToHex(inkOn(oklch, "#ffffff")) ?? primaryColor;
}

/** The company's colour as a line: the fill value rather than the ink, since a
 * border is decoration and not something anybody reads, softened with alpha so
 * the two cards frame their contents instead of competing with them. Expands
 * `#abc` — the settings accept it — because alpha only appends to six digits. */
function brandBorder(primaryColor: string): string {
  const hex = primaryColor.trim();
  const six = /^#[0-9a-f]{3}$/i.test(hex)
    ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
    : hex;
  return /^#[0-9a-f]{6}$/i.test(six) ? `${six}8f` : BORDER;
}

/**
 * The quote, laid out as a PDF document in its own right.
 *
 * Not a capture of the web page — React PDF has no browser and no CSS engine
 * of its own, so this is a second, deliberately simpler layout built from the
 * same data the portal reads (`companyDocumentSelect` / `quoteDocumentInclude`,
 * imported from the one place that defines them). Totals and section selection
 * still run through `calculateQuoteTotals` and `resolveSelectedSectionAmounts`
 * — the figures a customer sees here must be the ones they'd see live, not a
 * third implementation of what a quote adds up to.
 */
export async function buildQuotePdfDocument({
  company,
  quote,
  locale,
}: {
  company: PdfCompany;
  quote: PdfQuote;
  locale: Locale;
}) {
  ensureFontsRegistered();
  const [t, tRecord, tFingerprint] = await Promise.all([
    getTranslations({ locale, namespace: "portal" }),
    getTranslations({ locale, namespace: "portal.acceptanceRecord" }),
    getTranslations({ locale, namespace: "portal.fingerprint" }),
  ]);
  const money = (value: number) =>
    formatMoney(value, quote.currency, company.formatLocale);
  const ink = brandInk(company.primaryColor);
  const border = brandBorder(company.primaryColor);
  const reviewLinks = readLinks(company.reviewLinks);
  const taxLabel = quote.taxType;
  const showTaxBreakdown = taxIsInTotal(quote.taxDisplayMode);
  const hasSelectableSections =
    quote.pricingMode === PricingMode.SECTIONS &&
    quote.sections.some((section) => section.kind !== "INDEPENDENT");

  const totalLabel = (() => {
    if (quote.taxDisplayMode === "NO_TAX")
      return t("totalPlain", { currency: quote.currency });
    return showTaxBreakdown
      ? t("totalIncluding", { currency: quote.currency, tax: taxLabel })
      : t("totalExcluding", { currency: quote.currency, tax: taxLabel });
  })();

  // Sections with a choice attached are never frozen on the quote row itself
  // (only the acceptance freeze and a scheduled follow-up resave it) — the
  // live portal recomputes from `customerSelected` on every render, and this
  // has to match it rather than read `quote.total`, which would be stale the
  // moment a customer ticks a box.
  let resolvedTotals = {
    subtotal: Number(quote.subtotal),
    discount: Number(quote.discount),
    taxAmount: Number(quote.taxAmount),
    total: Number(quote.total),
  };
  let bundleDiscountApplied = 0;
  let includedSectionIds: Set<string> | null = null;

  if (hasSelectableSections) {
    const sections = quote.sections.map((section) => ({
      id: section.id,
      amount: Number(section.amount),
      discountType: section.discountType,
      discountValue: Number(section.discountValue),
      kind: section.kind,
      selectedByDefault: section.selectedByDefault,
    }));
    const selection: SectionSelectionState = Object.fromEntries(
      quote.sections.map((section) => [section.id, section.customerSelected]),
    );
    const bundle = bundleFrom({
      optionalDiscountThreshold: quote.optionalDiscountThreshold,
      optionalDiscountType: quote.optionalDiscountType,
      optionalDiscountValue:
        quote.optionalDiscountValue === null
          ? null
          : Number(quote.optionalDiscountValue),
    });
    const resolved = resolveSelectedSectionAmounts(sections, selection, bundle);
    includedSectionIds = new Set(resolved.included.map((s) => s.id));
    bundleDiscountApplied = resolved.bundleDiscountApplied;

    const totals = calculateQuoteTotals({
      sections: [resolved.sectionsTotal],
      taxRate: Number(quote.taxRate),
      discount: Number(quote.discountValue),
      discountType: quote.discountType,
      taxDisplayMode: quote.taxDisplayMode,
    });
    resolvedTotals = {
      subtotal: totals.subtotal,
      discount: totals.discount,
      taxAmount: totals.taxAmount,
      total: totals.total,
    };
  }

  return (
    <Document
      title={`${formatQuoteNumber(company.quotePrefix, quote.number)} — ${quote.title}`}
    >
      <Page size="A4" style={styles.page} wrap>
        <Header company={company} quote={quote} t={t} ink={ink} />
        <Parties company={company} quote={quote} t={t} ink={ink} border={border} />

        <Text style={styles.title}>
          {quote.quoteType ? `${quote.quoteType}: ` : ""}
          {quote.title}
        </Text>
        {quote.projectAddress ? (
          <Field label={t("projectAddress")} ink={ink}>
            {quote.projectAddress}
          </Field>
        ) : null}
        {quote.scope ? (
          <View style={styles.fieldSpacer}>
            <Text style={[styles.label, { color: ink }]}>{t("scope")}</Text>
            <RichTextPdf html={quote.scope} style={{ marginTop: 2 }} />
          </View>
        ) : null}

        {/* Under the title, where the portal puts it: the first thing anybody
            opening an answered quote wants to know is that it was answered. */}
        {quote.status === QuoteStatus.ACCEPTED && quote.acceptance ? (
          <Banner icon="accepted" color={company.primaryColor}>
            {t("accepted", {
              date: formatDateTime(
                quote.acceptance.acceptedAt,
                company.formatLocale,
                company.timezone,
              ),
            })}
          </Banner>
        ) : null}
        {quote.status === QuoteStatus.REJECTED ? (
          <Banner icon="declined" color={company.primaryColor}>
            {t("declined", {
              date: quote.decidedAt
                ? formatDateTime(
                    quote.decidedAt,
                    company.formatLocale,
                    company.timezone,
                  )
                : "",
            })}
          </Banner>
        ) : null}
        {/* The link stays open after a quote runs out, so its PDF can still be
            downloaded; it has to say on paper what the page says on screen. */}
        {quoteRanOut(quote) ? (
          <Banner icon="expired" color={company.primaryColor}>
            {quote.validUntil
              ? t("expired", {
                  date: formatDate(quote.validUntil, company.formatLocale, company.timezone),
                  company: company.name,
                })
              : t("expiredUndated", { company: company.name })}
          </Banner>
        ) : null}

        <View style={styles.introSection}>
          <RichTextPdf html={quote.intro} />
        </View>

        {/* A fragment, not a wrapping view: the page has to see each section
            as its own child for the spacer above it to move it to the next page. */}
        {quote.pricingMode === PricingMode.SECTIONS ? (
          <>
            {quote.sections.map((section, index) => (
              <SectionBox
                key={section.id}
                first={index === 0}
                section={section}
                money={money}
                t={t}
                included={
                  includedSectionIds ? includedSectionIds.has(section.id) : true
                }
                showStatus={hasSelectableSections}
              />
            ))}
          </>
        ) : (
          <View>
            {quote.items.map((item) => (
              <View key={item.id} style={styles.itemRow}>
                <Text style={styles.itemDescription}>
                  {item.description}{" "}
                  <Text style={{ color: MUTED }}>
                    × {Number(item.quantity)}
                  </Text>
                </Text>
                <Text>{money(Number(item.total))}</Text>
              </View>
            ))}
          </View>
        )}

        {quote.attachments.length > 0 ? (
          <Attachments attachments={quote.attachments} t={t} ink={ink} />
        ) : null}

        <View style={styles.totals}>
          <TotalsRow
            label={t("subtotal")}
            value={money(resolvedTotals.subtotal)}
          />
          {bundleDiscountApplied > 0 ? (
            <TotalsRow
              label={t("bundleDiscount")}
              value={`− ${money(bundleDiscountApplied)}`}
            />
          ) : null}
          {resolvedTotals.discount > 0 ? (
            <TotalsRow
              label={t("discount")}
              value={`− ${money(resolvedTotals.discount)}`}
            />
          ) : null}
          {showTaxBreakdown ? (
            <TotalsRow
              label={`${taxLabel} ${Number(quote.taxRate)}%`}
              value={money(resolvedTotals.taxAmount)}
            />
          ) : null}
          <View style={styles.grandTotalRow}>
            <Text style={styles.grandTotalLabel}>{totalLabel}</Text>
            <Text style={styles.grandTotalValue}>
              {money(resolvedTotals.total)}
            </Text>
          </View>
        </View>


        {quote.notes ? (
          <Block title={t("notes")}>
            <RichTextPdf html={quote.notes} />
          </Block>
        ) : null}
        {quote.terms ? (
          <Block title={t("termsOfQuotation")}>
            <RichTextPdf html={quote.terms} />
          </Block>
        ) : null}
        {quote.termsDocument ? (
          <View style={{ marginTop: 6 }}>
            <Link src={quote.termsDocument.url} style={styles.attachmentChip}>
              {quote.termsDocument.name}
            </Link>
          </View>
        ) : null}
        {quote.exclusions ? (
          <Block title={t("exclusions")}>
            <RichTextPdf html={quote.exclusions} />
          </Block>
        ) : null}

        {company.reviews.length > 0 || reviewLinks.length > 0 ? (
          <KeepTogether presence={REVIEWS_MIN_PRESENCE} />
        ) : null}
        {company.reviews.length > 0 || reviewLinks.length > 0 ? (
          <View style={styles.block}>
            <Text style={styles.blockTitle}>{t("reviews")}</Text>
            {company.reviews.length > 0 ? (
              <View style={styles.reviewsGrid}>
                {company.reviews.map((review) => (
                  <View key={review.id} style={styles.reviewCard} wrap={false}>
                    <Stars rating={review.rating} ink={ink} />
                    <Text style={styles.reviewBody}>{review.body}</Text>
                    <Text style={styles.reviewAuthor}>
                      {t("reviewBy", { author: review.author })}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            {/* Same list the portal shows under its reviews, and clickable
                here too: a PDF is opened on a screen at least as often as it
                is printed. */}
            {reviewLinks.length > 0 ? (
              <View style={styles.reviewLinks}>
                {reviewLinks.map((link) => (
                  <Link
                    key={link.url}
                    src={link.url}
                    style={[styles.reviewLink, { color: ink }]}
                  >
                    {t("readMoreReviews", { platform: link.name })}
                  </Link>
                ))}
              </View>
            ) : null}
          </View>
        ) : null}

        {quote.status === QuoteStatus.ACCEPTED && quote.acceptance ? (
          <AcceptanceRecord
            acceptance={quote.acceptance}
            company={company}
            t={t}
            tRecord={tRecord}
            tFingerprint={tFingerprint}
            ink={ink}
            border={border}
          />
        ) : null}

        {company.watermarkUrl ? (
          // eslint-disable-next-line jsx-a11y/alt-text
          <Image src={company.watermarkUrl} style={styles.watermark} fixed />
        ) : null}
      </Page>
    </Document>
  );
}

/** `buildQuotePdfDocument` resolves translations and totals; this just hands
 * the finished tree to React PDF's own renderer and waits for the bytes. */
export async function renderQuotePdfBuffer(
  input: Parameters<typeof buildQuotePdfDocument>[0],
): Promise<Buffer> {
  const document = await buildQuotePdfDocument(input);
  return renderToBuffer(document);
}

function Header({
  company,
  quote,
  t,
  ink,
}: {
  company: PdfCompany;
  quote: PdfQuote;
  t: Awaited<ReturnType<typeof getTranslations>>;
  ink: string;
}) {
  const reference = formatQuoteNumber(company.quotePrefix, quote.number);
  return (
    <View style={styles.headerRow}>
      {company.pdfLogoUrl ? (
        // No box around it, unlike the logo below: the box exists to give a
        // small square mark some presence, and a lock-up across half the page
        // already has it.
        // eslint-disable-next-line jsx-a11y/alt-text
        <Image src={company.pdfLogoUrl} style={styles.pdfLogo} />
      ) : company.logoUrl ? (
        <View style={styles.logoBox}>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          <Image src={company.logoUrl} style={styles.logoImage} />
        </View>
      ) : (
        <View
          style={[
            styles.logoBox,
            { backgroundColor: company.primaryColor, borderWidth: 0 },
          ]}
        >
          <Text style={styles.logoInitials}>{initials(company.name)}</Text>
        </View>
      )}

      <View style={styles.metaColumn}>
        <View style={styles.metaBlock}>
          <Text style={[styles.label, { color: ink }]}>{t("quoteNumber")}</Text>
          <Text style={styles.value}>{reference}</Text>
        </View>
        <View style={styles.metaBlock}>
          <Text style={[styles.label, { color: ink }]}>{t("date")}</Text>
          <Text style={styles.value}>
            {formatDate(
              quote.sentAt ?? quote.createdAt,
              company.formatLocale,
              company.timezone,
            )}
          </Text>
        </View>
        {quote.validUntil ? (
          <View style={styles.metaBlock}>
            <Text style={[styles.label, { color: ink }]}>
              {t("expiryDate")}
            </Text>
            <Text style={styles.value}>
              {formatDateTime(
                quote.validUntil,
                company.formatLocale,
                company.timezone,
              )}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function Parties({
  company,
  quote,
  t,
  ink,
  border,
}: {
  company: PdfCompany;
  quote: PdfQuote;
  t: Awaited<ReturnType<typeof getTranslations>>;
  ink: string;
  border: string;
}) {
  const issuer = quote.createdBy;
  return (
    <View style={styles.partyRow}>
      <View style={[styles.partyCard, { borderColor: border }]}>
        <Text style={[styles.label, { color: ink }]}>{t("from")}</Text>
        {issuer?.name ? (
          <Text style={[styles.strong, styles.fieldSpacer]}>{issuer.name}</Text>
        ) : null}
        {issuer?.jobTitle ? (
          <Text style={{ color: MUTED }}>{issuer.jobTitle}</Text>
        ) : null}
        <Text style={[styles.strong, styles.fieldSpacer]}>
          {company.legalName ?? company.name}
        </Text>
        {company.address ? (
          <Text style={{ color: MUTED }}>{company.address}</Text>
        ) : null}
        {company.website ? (
          <Text style={{ color: MUTED }}>{company.website}</Text>
        ) : null}
        {company.phone ? (
          <Field label={t("phone")} ink={ink}>
            {company.phone}
          </Field>
        ) : null}
        {company.taxId ? (
          <Field label={t("gstNumber")} ink={ink}>
            {company.taxId}
          </Field>
        ) : null}
      </View>

      <View style={[styles.partyCard, { borderColor: border }]}>
        <Text style={[styles.label, { color: ink }]}>{t("for")}</Text>
        {quote.clientCompanyName ? (
          <Text style={[styles.strong, styles.fieldSpacer]}>
            {quote.clientCompanyName}
          </Text>
        ) : quote.clientName ? (
          <Text style={[styles.strong, styles.fieldSpacer]}>
            {quote.clientName}
          </Text>
        ) : null}
        {quote.clientName && quote.clientCompanyName ? (
          <Field label={t("to")} ink={ink}>
            {quote.clientName}
          </Field>
        ) : null}
        {quote.clientEmail ? (
          <Field label={t("email")} ink={ink}>
            {quote.clientEmail}
          </Field>
        ) : null}
        {quote.clientPhone ? (
          <Field label={t("mobile")} ink={ink}>
            {quote.clientPhone}
          </Field>
        ) : null}
        {quote.recipients.length > 0 ? (
          <Field label={t("copyTo")} ink={ink}>
            {quote.recipients.map((recipient) => recipient.email).join("\n")}
          </Field>
        ) : null}
      </View>
    </View>
  );
}

function Field({
  label,
  ink,
  children,
}: {
  label: string;
  ink: string;
  children: string;
}) {
  return (
    <View style={styles.fieldSpacer}>
      <Text style={[styles.label, { color: ink }]}>{label}</Text>
      <Text style={{ color: MUTED, marginTop: 1 }}>{children}</Text>
    </View>
  );
}

function SectionBox({
  section,
  money,
  t,
  included,
  showStatus,
  first,
}: {
  section: PdfQuote["sections"][number];
  money: (value: number) => string;
  t: Awaited<ReturnType<typeof getTranslations>>;
  included: boolean;
  showStatus: boolean;
  first: boolean;
}) {
  const gross = Number(section.amount);
  const discountValue = Number(section.discountValue);
  const net = sectionNetAmount({
    amount: gross,
    discountType: section.discountType,
    discountValue,
  });
  const discountLabel =
    section.discountType === "PERCENT"
      ? t("sectionDiscountOff", { amount: `${discountValue}%` })
      : t("sectionDiscountOff", { amount: money(discountValue) });

  return (
    // Wraps, like everything that holds the company's prose. `wrap={false}` on
    // a box taller than a page doesn't move it to a page of its own — React PDF
    // keeps it, squeezes it into the one page with every line drawn over the
    // next, and pushes all that follows onto fresh pages. A scope of work is
    // exactly the text that grows past a page.
    //
    // The gap between boxes goes above each one rather than below (see
    // `introSection`), carried by the same view that keeps a box from starting
    // in the last few lines of a page.
    <>
      <KeepTogether presence={SECTION_MIN_PRESENCE} gap={first ? 0 : 14} />
      <View
        style={[
          styles.sectionBox,
          included ? undefined : styles.sectionBoxExcluded,
        ]}
      >
        <View style={styles.sectionBody}>
          <Text style={styles.sectionTitle}>{section.title}</Text>
          <RichTextPdf html={section.body} />
        </View>
        <View style={styles.sectionPriceCol}>
          {discountValue > 0 ? (
            <Text style={styles.sectionPriceWas}>{money(gross)}</Text>
          ) : null}
          {discountValue > 0 ? (
            <Text style={{ fontSize: 8, marginTop: 2 }}>{discountLabel}</Text>
          ) : null}
          <Text style={styles.sectionPrice}>{money(net)}</Text>
          {showStatus ? (
            <Text style={styles.sectionTag}>
              {included
                ? section.kind === "MULTIPLE_CHOICE"
                  ? "Chosen"
                  : "Included"
                : "Not included"}
            </Text>
          ) : null}
        </View>
      </View>
    </>
  );
}

function Attachments({
  attachments,
  t,
  ink,
}: {
  attachments: PdfQuote["attachments"];
  t: Awaited<ReturnType<typeof getTranslations>>;
  ink: string;
}) {
  return (
    <View style={{ marginVertical: 10 }}>
      <Text style={[styles.label, { color: ink }]}>{t("attachments")}</Text>
      <View style={styles.attachmentsList}>
        {attachments.map((attachment) => (
          <Link
            key={attachment.id}
            src={attachment.url}
            style={styles.attachmentChip}
          >
            {attachment.name}
          </Link>
        ))}
      </View>
    </View>
  );
}

const SIGNATURE_FRAME = { width: 220, height: 70 };

/**
 * What the customer accepted with, on paper: who, the statement exactly as it
 * stood, the signature, and the fingerprint behind it — the same rows
 * `AcceptanceFingerprint` shows on the web (`fingerprintRows`), laid out open
 * because a page has nothing to fold them into. It closes the document:
 * everything the quote says comes first, then the record of it being accepted.
 *
 * Translations are resolved by the caller: React PDF renders synchronously, so
 * nothing inside the document can await.
 */
function AcceptanceRecord({
  acceptance,
  company,
  t,
  tRecord: tr,
  tFingerprint: tf,
  ink,
  border,
}: {
  acceptance: NonNullable<PdfQuote["acceptance"]>;
  company: PdfCompany;
  t: Awaited<ReturnType<typeof getTranslations<"portal">>>;
  tRecord: Awaited<ReturnType<typeof getTranslations<"portal.acceptanceRecord">>>;
  tFingerprint: Awaited<ReturnType<typeof getTranslations<"portal.fingerprint">>>;
  ink: string;
  border: string;
}) {
  const rows = fingerprintRows(acceptance, tf, {
    formatLocale: company.formatLocale,
    timezone: company.timezone,
  });

  return (
    <>
      <KeepTogether presence={SECTION_MIN_PRESENCE} gap={18} />
      <View style={[styles.acceptanceCard, { borderColor: border }]}>
        <Text style={styles.blockTitle}>{tr("title")}</Text>

        <Text style={[styles.label, { color: ink }]}>{tr("acceptedBy")}</Text>
        <Text style={[styles.strong, { marginTop: 1 }]}>
          {acceptance.acceptedByName}
        </Text>

        <View style={styles.fieldSpacer}>
          <Text style={[styles.label, { color: ink }]}>{tr("statement")}</Text>
          <Text style={styles.statement}>{acceptance.statementText}</Text>
        </View>

        {acceptance.signatureData && acceptance.signatureType !== "NONE" ? (
          <View style={styles.fieldSpacer} wrap={false}>
            <Text style={[styles.label, { color: ink }]}>{t("signature")}</Text>
            {acceptance.signatureType === "DRAWN" ? (
              <DrawnSignature data={acceptance.signatureData} />
            ) : (
              <Text style={styles.typedSignature}>
                {acceptance.signatureData}
              </Text>
            )}
          </View>
        ) : null}

        {acceptance.orderReference ? (
          <Field label={tr("orderReference")} ink={ink}>
            {acceptance.orderReference}
          </Field>
        ) : null}
        {acceptance.additionalComments ? (
          <Field label={tr("comments")} ink={ink}>
            {acceptance.additionalComments}
          </Field>
        ) : null}

        <View style={{ marginTop: 12 }}>
          <Text style={[styles.label, { color: ink, marginBottom: 4 }]}>
            {tf("title")}
          </Text>
          {rows.map((row) => (
            <View key={row.key} style={styles.fingerprintRow} wrap={false}>
              <Text style={styles.fingerprintLabel}>{row.label}</Text>
              <View style={styles.fingerprintValue}>
                {row.lines.map((line, index) => (
                  <Text key={index} style={FINGERPRINT_TONE[line.tone]}>
                    {line.text}
                  </Text>
                ))}
              </View>
            </View>
          ))}
        </View>
      </View>
    </>
  );
}

const FINGERPRINT_TONE: Record<FingerprintTone, Styles[string]> = {
  time: { fontSize: 9 },
  address: { fontSize: 9 },
  addressStrong: { fontSize: 9, fontWeight: "bold" },
  code: { fontSize: 8 },
  codeMuted: { fontSize: 8, color: MUTED },
  hint: { fontSize: 8, color: MUTED },
  strong: { fontSize: 9, fontWeight: "bold" },
  plain: { fontSize: 9 },
};

/**
 * The drawn strokes, framed by their own extent like on the web
 * (`signatureViewBox`). React PDF has no `vector-effect`, so the line's weight
 * is set in the viewBox's own units, divided by the zoom the frame applies —
 * which keeps it the same on paper however small or large the signature was.
 */
function DrawnSignature({ data }: { data: string }) {
  const viewBox = signatureViewBox(data);
  const [, , width, height] = viewBox.split(" ").map(Number);
  const scale = Math.min(
    SIGNATURE_FRAME.width / width,
    SIGNATURE_FRAME.height / height,
  );
  return (
    <Svg
      width={SIGNATURE_FRAME.width}
      height={SIGNATURE_FRAME.height}
      viewBox={viewBox}
      preserveAspectRatio="xMinYMid meet"
      style={{ marginTop: 4 }}
    >
      <Path
        d={data}
        fill="none"
        stroke={FOREGROUND}
        strokeWidth={1.5 / scale}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/**
 * The answered-quote notice, drawn like the portal's: the company's colour as
 * the frame and the check, the same lucide marks (`CheckCircle2`, `XCircle`)
 * redrawn as PDF paths. Declined keeps a grey frame and icon, as it does there.
 */
function Banner({
  icon,
  color,
  children,
}: {
  icon: "accepted" | "declined" | "expired";
  color: string;
  children: string;
}) {
  const accepted = icon === "accepted";
  const stroke = accepted ? color : MUTED;
  return (
    <View
      style={[styles.banner, accepted ? { borderColor: color } : undefined]}
      wrap={false}
    >
      <Svg width={14} height={14} viewBox="0 0 24 24" style={styles.bannerIcon}>
        <Circle cx={12} cy={12} r={10} fill="none" stroke={stroke} strokeWidth={2} />
        <Path
          // lucide's `Clock` hands for a quote that ran out.
          d={accepted ? "m9 12 2 2 4-4" : icon === "expired" ? "M12 6v6l4 2" : "m15 9-6 6M9 9l6 6"}
          fill="none"
          stroke={stroke}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
      <Text style={{ flex: 1 }}>{children}</Text>
    </View>
  );
}

function TotalsRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.totalsRow}>
      <Text style={styles.totalsLabel}>{label}</Text>
      <Text style={styles.totalsValue}>{value}</Text>
    </View>
  );
}

function Block({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <KeepTogether presence={MIN_PRESENCE} />
      <View style={styles.block}>
        <Text style={styles.blockTitle}>{title}</Text>
        {children}
      </View>
    </>
  );
}

/**
 * An empty view that moves what follows it to the next page unless `presence`
 * points of it fit on this one.
 *
 * Its own node, at page level, because `minPresenceAhead` on the heading
 * itself does nothing: React PDF only honours it on a node with a sibling
 * before it in the same parent, and a heading is its block's first child. It
 * goes before the block rather than on it, because the prop measures the
 * siblings that follow, not the node's own content. Must be a direct child of
 * the page — inside a view it would be its first child, with the same problem.
 */
function KeepTogether({
  presence,
  gap = 0,
}: {
  presence: number;
  gap?: number;
}) {
  return <View minPresenceAhead={presence} style={{ height: gap }} />;
}

// The same outline lucide-react's `Star` draws on the web (`lucide-react/icons/star`),
// so a rating reads as the same mark in both places rather than a dot standing in for it.
const STAR_PATH =
  "M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z";

function Stars({ rating, ink }: { rating: number; ink: string }) {
  const filled = Math.max(0, Math.min(5, Math.round(rating)));
  return (
    <View style={styles.stars}>
      {Array.from({ length: 5 }, (_, index) => (
        <Svg
          key={index}
          width={11}
          height={11}
          viewBox="0 0 24 24"
          style={styles.star}
        >
          <Path d={STAR_PATH} fill={index < filled ? ink : "#e5e7eb"} />
        </Svg>
      ))}
    </View>
  );
}
