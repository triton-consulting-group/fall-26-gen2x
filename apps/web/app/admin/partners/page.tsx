import type { Metadata } from "next";
import Link from "next/link";
import { setPartnerStatusAction } from "@/app/admin/actions";
import { IntakeFlagPills } from "@/app/components/admin/intake";
import { StatusButton } from "@/app/components/admin/status-button";
import { formatDate, PageHeader, Panel, partnerStatusTone, Pill, Table, Td } from "@/app/components/admin/ui";
import { listPartners } from "@/lib/admin/queries";
import { labelFor, PARTNER_STATUSES } from "@/lib/admin/schema";
import { findDuplicates } from "@/lib/intake/duplicates";
import { AVAILABILITY_OPTIONS, EXPERTISE_OPTIONS, GEOGRAPHIC_FOCUS_OPTIONS } from "@/lib/forms/partner-application";

export const metadata: Metadata = {
  title: "Partners | Match.Bio",
};

const expertiseLabels = (values: string[] | null) =>
  (values ?? []).map((e) => labelFor(EXPERTISE_OPTIONS, e)).join(", ") || "—";

export default async function PartnersPage() {
  const partners = await listPartners();
  const duplicates = findDuplicates(partners);
  const queue = partners.filter((p) => p.status === "pending" || p.status === "reviewing");
  const directory = partners.filter((p) => p.status === "approved");
  const rejected = partners.length - queue.length - directory.length;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Partners"
        subtitle={`${directory.length} in the network · ${queue.length} to review${rejected ? ` · ${rejected} rejected` : ""}`}
      />

      <Panel title={`Applications to review (${queue.length})`}>
        {queue.length === 0 ? (
          <p className="px-5 py-4 text-sm text-[#6d7885]">No applications waiting. New ones from /partner-with-us appear here.</p>
        ) : (
          <ul className="mt-2 divide-y divide-[#eef2f5]">
            {queue.map((p) => (
              <li key={p.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    <Link href={`/admin/partners/${p.id}`} className="hover:underline">
                      {p.company_name}
                    </Link>
                    <Pill tone={partnerStatusTone[p.status] ?? "neutral"}>{labelFor(PARTNER_STATUSES, p.status)}</Pill>
                    <IntakeFlagPills duplicates={duplicates.get(p.id)} email={p.email} />
                  </p>
                  <p className="text-sm text-[#6d7885]">
                    {expertiseLabels(p.expertise)} · applied {formatDate(p.created_at)}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <StatusButton action={setPartnerStatusAction} id={p.id} status="approved" label="Approve" primary ariaLabel={`Approve ${p.company_name}`} />
                  {p.status === "pending" ? (
                    <StatusButton action={setPartnerStatusAction} id={p.id} status="reviewing" label="Mark reviewing" ariaLabel={`Mark ${p.company_name} as reviewing`} />
                  ) : null}
                  <StatusButton action={setPartnerStatusAction} id={p.id} status="rejected" label="Reject" ariaLabel={`Reject ${p.company_name}`} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title={`Network (${directory.length})`}>
        {directory.length === 0 ? (
          <p className="px-5 py-4 text-sm text-[#6d7885]">No approved partners yet.</p>
        ) : (
          <Table head={["Partner", "Expertise", "Availability", "Region"]}>
            {directory.map((p) => (
              <tr key={p.id} className="hover:bg-[#f9fbfc]">
                <Td>
                  <Link href={`/admin/partners/${p.id}`} className="font-semibold hover:underline">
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
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </div>
  );
}
