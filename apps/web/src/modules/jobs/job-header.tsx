import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Breadcrumbs, type Crumb } from "@/components/ui/breadcrumbs";

/**
 * The head of every page inside a job: its title, and under it the path —
 * Jobs › the job › the tool › … — which is also the way back from each step.
 * One component because there are fourteen of these pages, and each drew its
 * own arrow to its own idea of "back".
 *
 * Without a title it is only the path, for a page whose subject (a post, a
 * to-do, an event) carries its own heading further down.
 */
export async function JobHeader({
  job,
  trail = [],
  title,
  actions,
}: {
  job: { id: string; name: string };
  /** The steps after the job, ending with this page's own when it has a title. */
  trail?: Crumb[];
  title?: ReactNode;
  actions?: ReactNode;
}) {
  const [t, tCommon] = await Promise.all([getTranslations("jobs"), getTranslations("common")]);
  const items: Crumb[] = [
    { label: t("title"), href: "/jobs" },
    { label: job.name, href: trail.length > 0 ? `/jobs/${job.id}` : undefined },
    ...trail,
  ];

  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 space-y-1">
        {title ? <h1 className="text-title-2">{title}</h1> : null}
        <Breadcrumbs label={tCommon("breadcrumbs")} items={items} />
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
