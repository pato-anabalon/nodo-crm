import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  Bell,
  Building2,
  Clock,
  FileText,
  HardHat,
  Tags,
  LayoutTemplate,
  Mail,
  Package,
  Plug,
  Shield,
  Star,
  User,
  Users,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth/session";
import { cn } from "@/lib/utils";
import { settingsOverview } from "@/modules/settings/overview";
import { TEMPLATE_ORDER } from "@/modules/email-templates/kinds";

export async function generateMetadata() {
  const t = await getTranslations("settings");
  return { title: t("title") };
}

type Entry = {
  href: string;
  icon: LucideIcon;
  title: string;
  description: string;
  /** What is inside it, so the index says where there is work to do. */
  status: string;
  /** Empty reads as an invitation, not as a fault. */
  filled: boolean;
};

export default async function SettingsPage() {
  const ctx = await requirePermission("settings.read");
  const [t, tDocs, tApi, tReviews, tNotices, tTeam, tProfiles, tCatalogue, tTemplates, tEmails, tAccount, tTrades, tCategories] =
    await Promise.all([
      getTranslations("settings"),
      getTranslations("documents"),
      getTranslations("ingest"),
      getTranslations("settings.reviews"),
      getTranslations("notificationSettings"),
      getTranslations("team"),
      getTranslations("team.profiles"),
      getTranslations("catalogue"),
      getTranslations("quoteTemplates"),
      getTranslations("emailTemplates"),
      getTranslations("account"),
      getTranslations("trades"),
      getTranslations("postCategories"),
    ]);
  const tClock = await getTranslations("timeclockSettings");

  const has = await settingsOverview(ctx);
  const tState = await getTranslations("settings.state");

  /*
   * Four groups, because these are not ten peers: the company itself, what it
   * quotes with, what reaches the customer, and what connects to the outside.
   * Ten cards in a flat grid would be the old list with more air.
   */
  const groups: Array<{ label: string; items: Entry[] }> = [
    {
      label: t("groups.company"),
      items: [
        {
          href: "/settings/company",
          icon: Building2,
          title: t("profile.title"),
          description: t("profile.subtitle"),
          status: has.hasLogo
            ? tState("companyWithLogo", { name: has.companyName })
            : tState("companyNoLogo", { name: has.companyName }),
          filled: has.hasLogo,
        },
        {
          href: "/settings/team",
          icon: Users,
          title: tTeam("title"),
          description: tTeam("subtitle"),
          status: tState("team", { count: has.team }),
          filled: true,
        },
        {
          href: "/settings/profiles",
          icon: Shield,
          title: tProfiles("title"),
          description: tProfiles("subtitle"),
          status: tState("profiles", { count: has.profiles }),
          filled: true,
        },
        {
          href: "/settings/trades",
          icon: HardHat,
          title: tTrades("title"),
          description: tTrades("subtitle"),
          status: tState("trades", { count: has.trades }),
          filled: has.trades > 0,
        },
        {
          href: "/settings/timeclock",
          icon: Clock,
          title: tClock("title"),
          description: tClock("subtitle"),
          // Read off the context: the two durations are already in hand, no count to ask for.
          status:
            ctx.company.breakPolicy.mealBreakMinutes === 0
              ? tState("timeclockMealPaid", { rest: ctx.company.breakPolicy.restBreakMinutes })
              : tState("timeclock", {
                  rest: ctx.company.breakPolicy.restBreakMinutes,
                  meal: ctx.company.breakPolicy.mealBreakMinutes,
                }),
          filled: true,
        },
        {
          href: "/settings/post-categories",
          icon: Tags,
          title: tCategories("title"),
          description: tCategories("subtitle"),
          status: tState("postCategories", { count: has.postCategories }),
          filled: has.postCategories > 0,
        },
      ],
    },
    {
      label: t("groups.quoting"),
      items: [
        {
          href: "/settings/catalogue",
          icon: Package,
          title: tCatalogue("title"),
          description: tCatalogue("subtitle"),
          status: tState("catalogue", { count: has.catalogue }),
          filled: has.catalogue > 0,
        },
        {
          href: "/settings/templates",
          icon: LayoutTemplate,
          title: tTemplates("title"),
          description: tTemplates("subtitle"),
          status: tState("quoteTemplates", { count: has.quoteTemplates }),
          filled: has.quoteTemplates > 0,
        },
        {
          href: "/settings/documents",
          icon: FileText,
          title: tDocs("title"),
          description: tDocs("subtitle"),
          status: tState("documents", { count: has.documents }),
          filled: has.documents > 0,
        },
      ],
    },
    {
      label: t("groups.customer"),
      items: [
        {
          href: "/settings/emails",
          icon: Mail,
          title: tEmails("title"),
          description: tEmails("subtitle"),
          // The only one where the total matters: three still unworded is not
          // something a bare count would say.
          status: tState("emailTemplates", {
            count: has.emailTemplates,
            total: TEMPLATE_ORDER.length,
          }),
          filled: has.emailTemplates > 0,
        },
        {
          href: "/settings/reviews",
          icon: Star,
          title: tReviews("title"),
          description: tReviews("subtitle"),
          status: tState("reviews", { count: has.reviews }),
          filled: has.reviews > 0,
        },
      ],
    },
    {
      label: t("groups.connections"),
      items: [
        {
          href: "/settings/api",
          icon: Plug,
          title: tApi("title"),
          description: tApi("subtitle"),
          status: tState("ingestKeys", { count: has.ingestKeys }),
          filled: has.ingestKeys > 0,
        },
      ],
    },
  ];

  /*
   * Apart, and said out loud.
   *
   * Neither of these is the company's decision but this person's own — a
   * name and a photo belong to whoever is signed in, same as their own
   * email preferences below. Sitting them among company settings would read
   * as if they were one more.
   */
  const mine: Entry[] = [
    {
      href: "/settings/profile",
      icon: User,
      title: tAccount("title"),
      description: tAccount("subtitle"),
      status: ctx.user.name ?? tState("profileNoName"),
      filled: Boolean(ctx.user.name),
    },
    {
      href: "/settings/notifications",
      icon: Bell,
      title: tNotices("title"),
      description: tNotices("subtitle", { company: has.companyName }),
      status: tState("notices", { count: has.mutedNotices }),
      filled: true,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-title-2">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      {groups.map((group) => (
        <Group key={group.label} label={group.label}>
          {group.items.map((entry) => (
            <SettingCard key={entry.href} entry={entry} />
          ))}
        </Group>
      ))}

      <Group label={t("groups.mine")}>
        {mine.map((entry) => (
          <SettingCard key={entry.href} entry={entry} dashed />
        ))}
      </Group>
    </div>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-label text-muted-foreground">
        {label}
      </h2>
      {/*
        `auto-fit` rather than a column count: three across on a desktop, two on
        a tablet, one on a phone, with no breakpoints to maintain.
      */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </section>
  );
}

function SettingCard({ entry, dashed }: { entry: Entry; dashed?: boolean }) {
  const Icon = entry.icon;

  return (
    <Link
      href={entry.href}
      className={cn(
        "flex flex-col gap-3 rounded-2xl border border-muted bg-card p-5 shadow-card transition-shadow dark:border-border",
        "hover:shadow-raised",
        dashed && "border-dashed border-border shadow-none",
      )}
    >
      {/* The icon in a chip of the company's colour, as on the job's tools. */}
      <span className="flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-[var(--brand-ink)]">
          <Icon className="size-[18px]" />
        </span>
        <span className="text-callout font-semibold">{entry.title}</span>
      </span>

      <p className="text-xs leading-relaxed text-muted-foreground">{entry.description}</p>

      <span
        className={cn(
          "mt-auto border-t pt-3 text-xs",
          entry.filled ? "font-medium text-foreground" : "text-muted-foreground italic",
        )}
      >
        {entry.status}
      </span>
    </Link>
  );
}
