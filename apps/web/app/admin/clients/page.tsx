import type { Metadata } from "next";
import Link from "next/link";
import { IntakeFlagPills, needLabels } from "@/app/components/admin/intake";
import { clientStatusTone, formatDate, outlineButton, PageHeader, Panel, Pill, Table, Td } from "@/app/components/admin/ui";
import { listClients } from "@/lib/admin/queries";
import { CLIENT_STATUSES, labelFor } from "@/lib/admin/schema";
import { INDUSTRY_OPTIONS } from "@/lib/forms/client-intake";
import { categorizeClient } from "@/lib/intake/categorize";
import { findDuplicates } from "@/lib/intake/duplicates";

export const metadata: Metadata = {
  title: "Clients | Match.Bio",
};

export default async function ClientsPage() {
  const clients = await listClients();
  const duplicates = findDuplicates(clients);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Clients"
        subtitle={`${clients.length} ${clients.length === 1 ? "client" : "clients"} · from the intake forms and added here`}
        action={
          <Link href="/admin/clients/new" className={outlineButton}>
            Add client
          </Link>
        }
      />
      <Panel>
        {clients.length === 0 ? (
          <p className="px-5 py-6 text-sm text-[#6d7885]">No clients yet. Submissions from /work-with-us will appear here.</p>
        ) : (
          <Table head={["Company", "Contact", "Status", "Open needs", "Received"]}>
            {clients.map((c) => {
              const needs = categorizeClient(c).needs;
              const labels = needLabels(needs);
              return (
                <tr key={c.id} className="hover:bg-[#f9fbfc]">
                  <Td>
                    <Link href={`/admin/clients/${c.id}`} className="font-semibold hover:underline">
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
                      <>
                        <span className="font-medium">{labels.length}</span>
                        <span className="mt-0.5 block text-[#6d7885]">{labels.join(", ")}</span>
                      </>
                    ) : (
                      <span className="text-[#6d7885]">—</span>
                    )}
                  </Td>
                  <Td className="whitespace-nowrap text-[#6d7885]">{formatDate(c.created_at)}</Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Panel>
    </div>
  );
}
