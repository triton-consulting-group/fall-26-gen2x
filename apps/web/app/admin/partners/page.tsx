import type { Metadata } from "next";
import Link from "next/link";
import { setPartnerStatusAction } from "@/app/admin/actions";
import { IntakeFlagPills } from "@/app/components/admin/intake";
import { StatusButton } from "@/app/components/admin/status-button";
import { formatDate, PageHeader, Panel, partnerStatusTone, Pill, Rating, Table, Tabs, Td } from "@/app/components/admin/ui";
import type { PartnerRow } from "@/lib/admin/schema";
import { listPartners } from "@/lib/admin/queries";
import { labelFor, PARTNER_STATUSES } from "@/lib/admin/schema";
import { findDuplicates } from "@/lib/intake/duplicates";
import { AVAILABILITY_OPTIONS, EXPERTISE_OPTIONS, GEOGRAPHIC_FOCUS_OPTIONS } from "@/lib/forms/partner-application";

export const metadata: Metadata = {
  title: "Partners | Match.Bio",
};

const expertiseLabels = (values: string[] | null) =>
  (values ?? []).map((e) => labelFor(EXPERTISE_OPTIONS, e)).join(", ") || "—";

type View = "applications" | "network" | "rejected";

export default async function PartnersPage({ searchParams }: PageProps<"/admin/partners">) {
  const [partners, query] = await Promise.all([listPartners(), searchParams]);
  const duplicates = findDuplicates(partners);
  const queue = partners.filter((p) => p.status === "pending" || p.status === "reviewing");
  const directory = partners.filter((p) => p.status === "approved");
  const rejected = partners.filter((p) => p.status === "rejected");
  const requested = query.view;
  const view: View =
    requested === "applications" || requested === "network" || requested === "rejected" ? requested : queue.length ? "applications" : "network";

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Partners" />
      <Tabs
        active={view}
        tabs={[
          { key: "applications", label: "To review", href: "/admin/partners?view=applications", count: queue.length },
          { key: "network", label: "Network", href: "/admin/partners?view=network", count: directory.length },
          { key: "rejected", label: "Rejected", href: "/admin/partners?view=rejected", count: rejected.length },
        ]}
      />

      {view === "applications" ? (
        queue.length === 0 ? (
          <Panel>
            <p className="px-5 py-6 text-sm text-[#6d7885]">No applications waiting.</p>
          </Panel>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {queue.map((p) => (
              <li
                key={p.id}
                className="flex flex-col gap-4 rounded-xl border border-[#e7eef2] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/admin/partners/${p.id}`} className="text-[15px] font-semibold text-[#14104c] hover:underline">
                      {p.company_name}
                    </Link>
                    <Pill tone={partnerStatusTone[p.status] ?? "neutral"}>{labelFor(PARTNER_STATUSES, p.status)}</Pill>
                    <IntakeFlagPills duplicates={duplicates.get(p.id)} email={p.email} />
                  </div>
                  <p className="mt-1 text-sm text-[#6d7885]">
                    {p.contact_name} · applied {formatDate(p.created_at)}
                  </p>
                  {p.expertise?.length ? (
                    <p className="mt-3 flex flex-wrap gap-1.5">
                      {p.expertise.map((e) => (
                        <Pill key={e} tone="info">
                          {labelFor(EXPERTISE_OPTIONS, e)}
                        </Pill>
                      ))}
                    </p>
                  ) : null}
                  <p className="mt-3 text-sm text-[#3d4c5c]">
                    {labelFor(AVAILABILITY_OPTIONS, p.availability)} · {labelFor(GEOGRAPHIC_FOCUS_OPTIONS, p.geographic_focus)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#eef2f5] pt-4">
                  <Link href={`/admin/partners/${p.id}`} className="mr-auto text-sm text-[#0b7377] hover:underline">
                    View details
                  </Link>
                  <StatusButton action={setPartnerStatusAction} id={p.id} status="rejected" label="Reject" ariaLabel={`Reject ${p.company_name}`} />
                  {p.status === "pending" ? (
                    <StatusButton action={setPartnerStatusAction} id={p.id} status="reviewing" label="Mark reviewing" ariaLabel={`Mark ${p.company_name} as reviewing`} />
                  ) : null}
                  <StatusButton action={setPartnerStatusAction} id={p.id} status="approved" label="Approve" primary ariaLabel={`Approve ${p.company_name}`} />
                </div>
              </li>
            ))}
          </ul>
        )
      ) : (
        <Panel>
          {(view === "network" ? directory : rejected).length === 0 ? (
            <p className="px-5 py-6 text-sm text-[#6d7885]">{view === "network" ? "No approved partners yet." : "No rejected partners."}</p>
          ) : (
            <Table head={["Partner", "Expertise", "Availability", "Region", "Rating"]}>
              {(view === "network" ? directory : rejected).map((p: PartnerRow) => (
                <tr key={p.id} className="relative hover:bg-[#f9fbfc]">
                  <Td>
                    <Link href={`/admin/partners/${p.id}`} className="font-semibold after:absolute after:inset-0 hover:underline">
                      {p.company_name}
                    </Link>
                    <span className="block text-[#6d7885]">{p.contact_name}</span>
                    <span className="mt-1 flex flex-wrap gap-1.5 empty:hidden">
                      <IntakeFlagPills duplicates={duplicates.get(p.id)} email={p.email} />
                    </span>
                  </Td>
                  <Td className="max-w-xs">{expertiseLabels(p.expertise)}</Td>
                  <Td>{labelFor(AVAILABILITY_OPTIONS, p.availability)}</Td>
                  <Td>{labelFor(GEOGRAPHIC_FOCUS_OPTIONS, p.geographic_focus)}</Td>
                  <Td>
                    <Rating value={p.rating} />
                  </Td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
      )}
    </div>
  );
}
