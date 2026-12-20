import type { Permission } from "@nodo/core/auth/permissions";

export type NavItem = {
  href: string;
  /** Key under `nav.*` in the message file; the text is translated on render. */
  labelKey:
    | "dashboard"
    | "leads"
    | "quotes"
    | "jobs"
    | "lineup"
    | "timesheets"
    | "contacts"
    | "clients"
    | "tasks"
    | "reports"
    | "settings";
  icon:
    | "gauge"
    | "users"
    | "file-text"
    | "briefcase"
    | "calendar-range"
    | "clock"
    | "contact"
    | "building"
    | "check"
    | "chart"
    | "settings";
  /**
   * The titled group it sits under, as the kit's sidebar has them. The
   * overview has none: it heads the menu on its own.
   */
  section?: NavSection;
  /** Minimum permission for the item to appear in the menu. */
  permission?: Permission;
  /**
   * A module that has no screen yet. It stays declared so the menu order isn't
   * lost, but it isn't shown: a link that leads to a 404 is worse than absent.
   */
  pending?: true;
};

export type NavSection = "sales" | "work" | "company";

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", labelKey: "dashboard", icon: "gauge" },
  { href: "/leads", labelKey: "leads", icon: "users", section: "sales", permission: "leads.read" },
  { href: "/quotes", labelKey: "quotes", icon: "file-text", section: "sales", permission: "quotes.read" },
  { href: "/contacts", labelKey: "contacts", icon: "contact", section: "sales", permission: "contacts.read" },
  { href: "/clients", labelKey: "clients", icon: "building", section: "sales", permission: "contacts.read" },
  { href: "/tasks", labelKey: "tasks", icon: "check", section: "sales", permission: "leads.read" },
  { href: "/reports", labelKey: "reports", icon: "chart", section: "sales", permission: "reports.read" },
  { href: "/jobs", labelKey: "jobs", icon: "briefcase", section: "work", permission: "jobs.read" },
  { href: "/lineup", labelKey: "lineup", icon: "calendar-range", section: "work", permission: "lineup.read" },
  { href: "/timesheets", labelKey: "timesheets", icon: "clock", section: "work", permission: "timeclock.read.all" },
  { href: "/settings", labelKey: "settings", icon: "settings", section: "company", permission: "settings.read" },
] as const;

export function visibleNavItems(permissions: Set<Permission>): NavItem[] {
  return NAV_ITEMS.filter(
    (item) => !item.pending && (!item.permission || permissions.has(item.permission)),
  );
}

/**
 * The visible items cut into their titled groups, in menu order. A group with
 * nothing this profile may see doesn't appear at all — a title over nothing is
 * a worker's sidebar headed "Sales".
 */
export function navSections(items: NavItem[]): { section: NavSection | null; items: NavItem[] }[] {
  const out: { section: NavSection | null; items: NavItem[] }[] = [];
  for (const item of items) {
    const section = item.section ?? null;
    const last = out.at(-1);
    if (last && last.section === section) last.items.push(item);
    else out.push({ section, items: [item] });
  }
  return out;
}

/** The active item is the most specific route that matches the current one. */
export function isNavItemActive(item: NavItem, pathname: string): boolean {
  if (item.href === "/") return pathname === "/";
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
