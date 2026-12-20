import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { can, requirePermission } from "@/lib/auth/session";
import { Card, CardContent } from "@/components/ui/card";
import { roleDisplayName } from "@/lib/auth/role-name";
import { listCompanyRoles } from "@/modules/team/service";
import { createRoleAction } from "@/modules/team/actions";
import { NewRoleForm } from "@/modules/team/new-role-form";
import { SettingsHeader } from "@/modules/settings/settings-header";

export async function generateMetadata() {
  const t = await getTranslations("team.profiles");
  return { title: t("title") };
}

export default async function ProfilesPage() {
  const ctx = await requirePermission("roles.read");
  const [t, tRoles] = await Promise.all([
    getTranslations("team.profiles"),
    getTranslations("roles"),
  ]);
  const roles = await listCompanyRoles(ctx);

  return (
    <div className="space-y-6">
      <SettingsHeader title={t("title")} subtitle={t("subtitle")} />

      <Card className="gap-0 overflow-hidden py-0">
        <CardContent className="divide-y p-0">
          {roles.map((role) => (
            <Link
              key={role.id}
              href={`/settings/profiles/${role.id}`}
              className="flex items-center gap-3 px-6 py-4 transition-colors hover:bg-panel"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">
                  {roleDisplayName({ key: role.key, name: role.name }, tRoles)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t("counts", { features: role.permissionCount, people: role.memberCount })}
                </p>
              </div>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          ))}
        </CardContent>
      </Card>

      {can(ctx, "roles.update") ? (
        <NewRoleForm
          roles={roles.map((role) => ({
            id: role.id,
            label: roleDisplayName({ key: role.key, name: role.name }, tRoles),
          }))}
          // Sales is where a company's own profiles usually start from: broad
          // enough to be useful, short of administering anything.
          defaultCopyFrom={roles.find((role) => role.key === "SALES")?.id ?? ""}
          action={createRoleAction}
        />
      ) : null}
    </div>
  );
}
