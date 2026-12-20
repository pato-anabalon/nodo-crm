import type { CompanyContext } from "@/lib/auth/session";
import type { NotificationKind } from "@/generated/prisma/enums";
import { preferenceMap } from "./preferences";

/** This person's switches in this company, the unset ones on. */
export async function preferencesOf(ctx: CompanyContext) {
  const stored = await ctx.db.notificationPreference.findMany({
    where: { userId: ctx.user.id },
    select: { kind: true, enabled: true },
  });
  return preferenceMap(stored);
}

/**
 * One kind on or off for the person signed in — the web's checkbox and the
 * app's switch both. Their own notices, so no permission; `ctx.db` and the
 * signed-in id keep anybody from writing somebody else's.
 */
export async function setPreference(ctx: CompanyContext, kind: NotificationKind, enabled: boolean) {
  await ctx.db.notificationPreference.upsert({
    where: { userId_companyId_kind: { userId: ctx.user.id, companyId: ctx.company.id, kind } },
    create: { userId: ctx.user.id, companyId: ctx.company.id, kind, enabled },
    update: { enabled },
  });
}
