import Link from "next/link";
import { SearchInput } from "@/components/ui/search-input";
import { Pagination } from "@/components/ui/pagination";
import { Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { can, requireCompanyContext } from "@/lib/auth/session";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCard,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { contactDisplayName } from "@/modules/contacts/identity";
import { contactFiltersFromParams } from "@/modules/contacts/schemas";
import { ContactCards } from "@/modules/contacts/contact-cards";
import { listContacts } from "@/modules/contacts/service";

export async function generateMetadata() {
  const t = await getTranslations("contacts");
  return { title: t("title") };
}

export default async function ContactsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requireCompanyContext();
  const [t, tCommon] = await Promise.all([
    getTranslations("contacts"),
    getTranslations("common"),
  ]);

  if (!can(ctx, "contacts.read")) {
    return <p className="text-sm text-muted-foreground">{t("noAccess")}</p>;
  }

  const filters = contactFiltersFromParams(await searchParams);
  const { items, total, page, pageCount } = await listContacts(ctx, filters);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-title-2">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("count", { count: total })}</p>
        </div>

        {can(ctx, "contacts.create") ? (
          <Button asChild>
            <Link href="/contacts/new">
              <Plus className="size-4" />
              {t("new")}
            </Link>
          </Button>
        ) : null}
      </div>

      <form className="flex flex-wrap gap-2">
        <SearchInput name="q" defaultValue={filters.q ?? ""} placeholder={t("searchPlaceholder")} />
        <Button type="submit" variant="secondary">
          {tCommon("search")}
        </Button>
      </form>

      <ContactCards
        storageKey={`contacts.cardVariant:${ctx.user.id}`}
        empty={t("empty")}
        contacts={items.map((contact) => ({
          id: contact.id,
          href: `/contacts/${contact.id}`,
          name: contactDisplayName(contact),
          position: contact.position,
          companyName: contact.clientCompany?.name ?? null,
          email: contact.email,
          phone: contact.phone,
          leadCount: contact._count.leads,
        }))}
      />

      <TableCard className="hidden sm:block">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("columns.name")}</TableHead>
                  <TableHead>{t("columns.email")}</TableHead>
                  <TableHead>{t("columns.phone")}</TableHead>
                  <TableHead>{t("columns.account")}</TableHead>
                  <TableHead className="text-right">{t("columns.leads")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-10 text-center text-sm text-muted-foreground">
                      {t("empty")}
                    </TableCell>
                  </TableRow>
                ) : (
                  items.map((contact) => (
                    <TableRow key={contact.id}>
                      <TableCell>
                        <Link href={`/contacts/${contact.id}`} className="font-semibold hover:underline">
                          {contactDisplayName(contact)}
                        </Link>
                        {contact.position ? (
                          <p className="text-xs text-muted-foreground">{contact.position}</p>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {contact.email ?? tCommon("none")}
                      </TableCell>
                      <TableCell className="text-sm whitespace-nowrap text-muted-foreground">
                        {contact.phone ?? tCommon("none")}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {contact.clientCompany?.name ?? tCommon("none")}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {contact._count.leads}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
      </TableCard>
      <Pagination
        page={page}
        pageCount={pageCount}
        href={(n) => `/contacts?page=${n}${filters.q ? `&q=${encodeURIComponent(filters.q)}` : ""}`}
        summary={tCommon("pageOf", { page, total: pageCount })}
        previousLabel={tCommon("previous")}
        nextLabel={tCommon("next")}
      />
    </div>
  );
}
