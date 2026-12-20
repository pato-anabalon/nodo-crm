import { getTranslations } from "next-intl/server";

/**
 * Change against the previous period.
 *
 * Deliberately in text ink with an arrow rather than in red and green: whether
 * a rise is good depends on the measure — more quotes waiting is not the same
 * kind of news as more accepted — and colouring it would assert something the
 * panel doesn't know. The arrow gives the direction; the reader supplies the
 * judgement.
 */
export async function Delta({
  change,
  previousLabel,
}: {
  change: number | null;
  previousLabel: string;
}) {
  const t = await getTranslations("reports");

  if (change === null) {
    return <span className="text-xs text-muted-foreground">{t("noPrevious")}</span>;
  }

  const arrow = change > 0 ? "▲" : change < 0 ? "▼" : "→";

  return (
    <span className="text-xs text-muted-foreground">
      {/* The kit's change chip, in the neutral badge's colours for the
          reason above. */}
      <span className="mr-1.5 inline-flex items-center gap-1 rounded-sm bg-muted px-1.5 py-0.5 font-medium text-secondary-foreground tabular-nums">
        <span aria-hidden>{arrow}</span>
        {t("changeValue", { change: Math.abs(change) })}
      </span>
      {t("versus", { period: previousLabel })}
    </span>
  );
}
