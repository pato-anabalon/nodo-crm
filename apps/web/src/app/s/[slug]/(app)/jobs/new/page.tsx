import { getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth/session";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Card, CardContent } from "@/components/ui/card";
import { JobForm } from "@/modules/jobs/job-form";
import { createJobAction } from "@/modules/jobs/actions";

export async function generateMetadata() {
  const t = await getTranslations("jobs");
  return { title: t("new") };
}

export default async function NewJobPage() {
  await requirePermission("jobs.create");
  const [t, tCommon] = await Promise.all([getTranslations("jobs"), getTranslations("common")]);

  return (
    <div className="max-w-2xl space-y-6">
      <div className="space-y-1">
        <h1 className="text-title-2">{t("new")}</h1>
        <Breadcrumbs label={tCommon("breadcrumbs")} items={[{ label: t("title"), href: "/jobs" }, { label: t("new") }]} />
        <p className="text-sm text-muted-foreground">{t("newSubtitle")}</p>
      </div>

      <Card>
        <CardContent>
          <JobForm action={createJobAction} withDates submitLabel={t("create")} pendingLabel={t("creating")} />
        </CardContent>
      </Card>
    </div>
  );
}
