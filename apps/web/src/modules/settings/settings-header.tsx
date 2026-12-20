import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Breadcrumbs, type Crumb } from "@/components/ui/breadcrumbs";

/**
 * The heading of a settings screen, with the way back under it.
 *
 * Every one of these is reached from the index and has nowhere else to go, but
 * the only way back was the sidebar's Settings — which is a link to the module,
 * not to the screen you came from, and reads as leaving rather than returning.
 * The kit's path under the title says where the screen hangs from and is the
 * way back from each step: Settings › Profiles › Sales.
 *
 * The header itself was written out eleven times, identically. It is one
 * component now for the same reason the path is: the twelfth screen gets both
 * without anybody remembering to add them.
 */
export async function SettingsHeader({
  title,
  subtitle,
  back,
  action,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  /**
   * A step between the index and this screen, for one that hangs off another
   * screen rather than off the index — a profile's permission grid sits under
   * Profiles.
   */
  back?: { href: string; label: string };
  /** A control for the screen as a whole, at the far end of the row. */
  action?: ReactNode;
}) {
  const [t, tCommon] = await Promise.all([getTranslations("settings"), getTranslations("common")]);
  const items: Crumb[] = [
    { label: t("title"), href: "/settings" },
    ...(back ? [{ label: back.label, href: back.href }] : []),
    { label: title },
  ];

  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 flex-1 space-y-1">
        <h1 className="text-title-2">{title}</h1>
        <Breadcrumbs label={tCommon("breadcrumbs")} items={items} />
        {subtitle ? <p className="pt-1 text-sm text-muted-foreground">{subtitle}</p> : null}
      </div>

      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
