"use client";

import { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  Briefcase,
  Building2,
  CalendarRange,
  Clock,
  ChartLine,
  Contact,
  CircleCheck,
  FileText,
  Gauge,
  Loader2,
  Menu,
  Settings,
  Users,
} from "lucide-react";
import { CompanyLogo } from "@/components/company-logo";
import { isNavItemActive, navSections, type NavItem } from "@/lib/navigation";
import { IntentLink } from "@/components/intent-link";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

const ICONS = {
  gauge: Gauge,
  users: Users,
  "file-text": FileText,
  briefcase: Briefcase,
  "calendar-range": CalendarRange,
  clock: Clock,
  contact: Contact,
  building: Building2,
  check: CircleCheck,
  chart: ChartLine,
  settings: Settings,
} as const;

type SidebarProps = {
  companyName: string;
  logoUrl: string | null;
  items: NavItem[];
};

function SidebarBrand({ companyName, logoUrl }: Omit<SidebarProps, "items">) {
  return (
    <div className="flex h-16 shrink-0 items-center gap-3 px-5">
      <CompanyLogo name={companyName} logoUrl={logoUrl} size="sm" />
      {/* Smaller than a heading, and allowed a second line: a company's legal
          name runs long ("PlasterPro Solution Limited") and cut short it reads
          as somebody else's. */}
      <span className="line-clamp-2 text-callout leading-tight font-semibold">{companyName}</span>
    </div>
  );
}

/**
 * Must be a child of the `Link` it reports on — `useLinkStatus` reads the
 * nearest one's pending state, not whichever link happens to be on screen.
 * The spinner is the only sign a click did anything until the segment's own
 * `loading.tsx` takes over.
 */
function NavLinkPending() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return <Loader2 className="ml-auto size-3.5 shrink-0 animate-spin" />;
}

function SidebarLinks({
  items,
  pathname,
  onNavigate,
}: {
  items: NavItem[];
  pathname: string;
  onNavigate?: () => void;
}) {
  const t = useTranslations("nav");

  return (
    // No right padding: the chosen item runs to the sidebar's edge, so it
    // reads as a tab of the page beside it (the kit's shape).
    <nav className="flex min-h-0 flex-1 flex-col overflow-y-auto py-2 pl-3">
      {navSections(items).map(({ section, items: group }) => (
        <div key={section ?? "top"} className="flex flex-col gap-1 pb-4">
          {section ? (
            <p className="px-4 pt-2 pb-2 text-sm font-medium text-foreground">{t(`sections.${section}`)}</p>
          ) : null}
          {group.map((item) => {
            const Icon = ICONS[item.icon];
            const active = isNavItemActive(item, pathname);

            return (
              <IntentLink
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  // The border is on every item, clear until chosen, so choosing
                  // one moves nothing. Open on the right: the tab runs into the
                  // panel through the sidebar's edge, and its outline is what
                  // sets it off from a white sidebar in light mode.
                  "flex items-center gap-3 rounded-l-full border border-r-0 border-transparent py-2.5 pr-3 pl-4 text-sm transition-colors",
                  active
                    ? "border-sidebar-border bg-panel font-medium text-foreground"
                    : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                )}
              >
                <Icon className={cn("size-[18px] shrink-0", active ? "text-primary" : "text-muted-foreground")} />
                {t(item.labelKey)}
                <NavLinkPending />
              </IntentLink>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

export function AppSidebar({ companyName, logoUrl, items }: SidebarProps) {
  const pathname = usePathname();

  return (
    // The edge is an inset shadow, not a border: it paints under the items, so
    // the chosen one covers it and joins the panel.
    <aside className="no-print hidden h-full w-[260px] shrink-0 flex-col bg-sidebar shadow-[inset_-1px_0_0_var(--sidebar-border)] md:flex">
      <SidebarBrand companyName={companyName} logoUrl={logoUrl} />
      <SidebarLinks items={items} pathname={pathname} />
    </aside>
  );
}

/**
 * The same nav, reached from a hamburger in the header on narrow screens
 * instead of the `aside`, which `AppSidebar` keeps hidden below `md`. It
 * closes itself on navigation: the sheet sits in the layout, which persists
 * across route changes, so nothing else would close it.
 */
export function MobileNav({ companyName, logoUrl, items }: SidebarProps) {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="no-print md:hidden">
          <Menu className="size-4" />
          <span className="sr-only">{t("openMenu")}</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 gap-0 p-0">
        <SheetTitle className="sr-only">{companyName}</SheetTitle>
        <SidebarBrand companyName={companyName} logoUrl={logoUrl} />
        <SidebarLinks
          items={items}
          pathname={pathname}
          onNavigate={() => setOpen(false)}
        />
      </SheetContent>
    </Sheet>
  );
}
