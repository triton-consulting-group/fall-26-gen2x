import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { IntakeFlagPills, needLabels } from "@/app/components/admin/intake";
import { clientStatusTone, formatDate, PageHeader, Panel, Pill, primaryButton, Table, Tabs, Td } from "@/app/components/admin/ui";
import { listClients } from "@/lib/admin/queries";
import { CLIENT_STATUSES, labelFor } from "@/lib/admin/schema";
import { INDUSTRY_OPTIONS } from "@/lib/forms/client-intake";
import { categorizeClient } from "@/lib/intake/categorize";
import { findDuplicates } from "@/lib/intake/duplicates";

export const metadata: Metadata = {
  title: "Clients | Match.Bio",
};

const FILTERS = {
  open: { label: "In progress", statuses: ["new", "details_requested", "details_received", "matching"] },
  matched: { label: "Matched", statuses: ["matched"] },
  closed: { label: "Closed", statuses: ["closed"] },
  all: { label: "All", statuses: null },
} as const;
type Filter = keyof typeof FILTERS;
const DEFAULT_FILTER: Filter = "open";

/** Pipeline order for the grouped list, with the next step for each stage. */
const STAGES: { status: string; title: string; next?: string }[] = [
  { status: "new", title: "New leads", next: "Request project details" },
  { status: "details_requested", title: "Waiting on details", next: "Follow up if there's no reply in a week" },
  { status: "details_received", title: "Ready to match", next: "Run matching" },
  { status: "matching", title: "Matching", next: "Review suggested matches" },
  { status: "matched", title: "Matched", next: "Start or track the intro" },
  { status: "closed", title: "Closed" },
];

export default async function ClientsPage({ searchParams }: PageProps<"/admin/clients">) {
  const [all, query] = await Promise.all([listClients(), searchParams]);
  const duplicates = findDuplicates(all);
  const filter: Filter = typeof query.status === "string" && query.status in FILTERS ? (query.status as Filter) : DEFAULT_FILTER;
  const q = typeof query.q === "string" ? query.q.trim() : "";
  const inFilter = (f: Filter, status: string) => {
    const allowed = FILTERS[f].statuses as readonly string[] | null;
    return !allowed || allowed.includes(status);
  };
  const needle = q.toLowerCase();
  const clients = all.filter(
    (c) => inFilter(filter, c.status) && (!needle || [c.company_name, c.contact_name, c.email].some((v) => v?.toLowerCase().includes(needle))),
  );
  const newestFirst = (a: { created_at: string }, b: { created_at: string }) => b.created_at.localeCompare(a.created_at);
  const known = new Set(STAGES.map((st) => st.status));
  const groups = [
    ...STAGES.map((st) => ({ ...st, rows: clients.filter((c) => c.status === st.status).sort(newestFirst) })),
    { status: "other", title: "Other", next: undefined, rows: clients.filter((c) => !known.has(c.status)).sort(newestFirst) },
  ].filter((g) => g.rows.length);
  const link = (f: Filter) => {
    const params = new URLSearchParams();
    if (f !== DEFAULT_FILTER) params.set("status", f);
    if (q) params.set("q", q);
    const s = params.toString();
    return s ? `/admin/clients?${s}` : "/admin/clients";
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Clients"
        action={
          <Link href="/admin/clients/new" className={primaryButton}>
            Add client
          </Link>
        }
      />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <Tabs
          active={filter}
          tabs={(Object.keys(FILTERS) as Filter[]).map((f) => ({
            key: f,
            label: FILTERS[f].label,
            href: link(f),
            count: all.filter((c) => inFilter(f, c.status)).length,
          }))}
        />
        <form className="flex gap-2" role="search">
          {filter !== DEFAULT_FILTER ? <input type="hidden" name="status" value={filter} /> : null}
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search company, contact or email"
            aria-label="Search clients"
            className="w-64 rounded-lg border border-[#d7dee6] bg-white px-3 py-1.5 text-sm placeholder:text-[#9aa5b1] focus:border-[#0b7377] focus:outline-none"
          />
        </form>
      </div>
      <Panel>
        {clients.length === 0 ? (
          <p className="px-5 py-6 text-sm text-[#6d7885]">{all.length === 0 ? "No clients yet." : "No clients match."}</p>
        ) : (
          <Table head={["Company", "Contact", "Status", "Needs", "Received"]}>
            {groups.map((g) => (
              <Fragment key={g.status}>
                {groups.length > 1 || g.next ? (
                  <tr className="bg-[#f6f9fa]">
                    <th colSpan={5} scope="colgroup" className="px-5 py-2 text-left font-normal">
                      <span className="text-xs font-semibold uppercase tracking-wide text-[#14104c]">
                        {g.title} <span className="text-[#7b8794]">{g.rows.length}</span>
                      </span>
                      {g.next ? <span className="ml-3 text-xs text-[#6d7885]">Next: {g.next}</span> : null}
                    </th>
                  </tr>
                ) : null}
                {g.rows.map((c) => {
                  const needs = categorizeClient(c).needs;
                  const labels = needLabels(needs);
                  return (
                    <tr key={c.id} className="relative cursor-pointer hover:bg-[#f9fbfc]">
                      <Td>
                        <Link href={`/admin/clients/${c.id}`} className="font-semibold after:absolute after:inset-0 hover:underline">
                          {c.company_name}
                        </Link>
                        <span className="block text-[#6d7885]">{labelFor(INDUSTRY_OPTIONS, c.industry)}</span>
                        <span className="mt-1 flex flex-wrap gap-1.5 empty:hidden">
                          <IntakeFlagPills duplicates={duplicates.get(c.id)} email={c.email} />
                        </span>
                      </Td>
                      <Td>
                        {c.contact_name}
                        <span className="block text-[#6d7885]">{c.email}</span>
                      </Td>
                      <Td>
                        <Pill tone={clientStatusTone[c.status] ?? "neutral"}>{labelFor(CLIENT_STATUSES, c.status)}</Pill>
                      </Td>
                      <Td className="max-w-xs">
                        {labels.length ? (
                          <span className="text-[#3d4c5c]">{labels.join(", ")}</span>
                        ) : (
                          <span className="text-[#6d7885]">—</span>
                        )}
                      </Td>
                      <Td className="whitespace-nowrap text-[#6d7885]">{formatDate(c.created_at)}</Td>
                    </tr>
                  );
                })}
              </Fragment>
            ))}
          </Table>
        )}
      </Panel>
    </div>
  );
}
