import { getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth/session";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { LeadForm } from "@/modules/leads/lead-form";
import { createLeadAction } from "@/modules/leads/actions";
import { searchContactsAction } from "@/modules/contacts/actions";
import { listCompanyMembers } from "@/modules/team/service";
import { listSourceOptions } from "@/modules/leads/service";

export async function generateMetadata() {
  const t = await getTranslations("leads");
  return { title: t("new") };
}

export default async function NuevoLeadPage() {
  const ctx = await requirePermission("leads.create");
  const [t, tCommon] = await Promise.all([getTranslations("leads"), getTranslations("common")]);

  const canAssign = ctx.permissions.has("leads.assign");
  const members = canAssign ? await listCompanyMembers(ctx) : [];
  const sourceOptions = await listSourceOptions(ctx);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-title-2">{t("new")}</h1>
        <Breadcrumbs
          label={tCommon("breadcrumbs")}
          items={[{ label: t("title"), href: "/leads" }, { label: t("new") }]}
        />
      </div>

      <LeadForm
        action={createLeadAction}
        members={members}
        canAssign={canAssign}
        submitLabel={t("create")}
        currency={ctx.company.currency}
        searchContacts={searchContactsAction}
        sourceOptions={sourceOptions}
        defaults={{ ownerId: ctx.user.id }}
      />
    </div>
  );
}
