import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { updatePartnerAction } from "@/app/admin/actions";
import { DossierPanel } from "@/app/components/admin/dossier";
import { IntakeChecks } from "@/app/components/admin/intake";
import { PrivateNotes } from "@/app/components/admin/private-notes";
import { PartnerForm } from "@/app/components/admin/record-forms";
import { BackLink, formatDate, matchStatusTone, PageHeader, Panel, partnerStatusTone, Pill } from "@/app/components/admin/ui";
import { listPrivateNotes } from "@/lib/admin/private-notes-store";
import { getPartner } from "@/lib/admin/queries";
import { getSources } from "@/lib/dossier/source-store";
import { activeFacts } from "@/lib/dossier/sources";
import { getDossier } from "@/lib/dossier/store";
import { labelFor, MATCH_STATUSES, PARTNER_STATUSES } from "@/lib/admin/schema";

export const metadata: Metadata = {
  title: "Partner | Match.Bio",
};

export default async function PartnerDetailPage({ params }: PageProps<"/admin/partners/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [{ partner, matches, duplicates }, notes, allFacts, sources] = await Promise.all([
    getPartner(id),
    listPrivateNotes("partner", id),
    getDossier("partner", id),
    getSources(),
  ]);
  if (!partner) notFound();
  const dossier = activeFacts(allFacts, sources, "partner");

  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <BackLink href="/admin/partners">Partners</BackLink>
      <PageHeader
        title={partner.company_name}
        subtitle={
          <>
            {partner.contact_name} · {partner.email} · applied {formatDate(partner.created_at)}
          </>
        }
        action={<Pill tone={partnerStatusTone[partner.status] ?? "neutral"}>{labelFor(PARTNER_STATUSES, partner.status)}</Pill>}
      />

      <IntakeChecks kind="partner" duplicates={duplicates} email={partner.email} />
      <DossierPanel type="partner" company={partner} facts={dossier} sources={sources} />
      <PrivateNotes type="partner" companyId={partner.id} notes={notes} />

      <Panel title={`Matched clients (${matches.length})`}>
        {matches.length === 0 ? (
          <p className="px-5 py-4 text-sm text-[#6d7885]">Not matched with any clients yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-[#eef2f5]">
            {matches.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-4 px-5 py-3.5 text-sm">
                {m.client ? (
                  <Link href={`/admin/clients/${m.client.id}`} className="font-semibold hover:underline">
                    {m.client.company_name}
                  </Link>
                ) : (
                  "Unknown client"
                )}
                <Pill tone={matchStatusTone[m.status] ?? "neutral"}>{labelFor(MATCH_STATUSES, m.status)}</Pill>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Partner details">
        <PartnerForm action={updatePartnerAction.bind(null, partner.id)} partner={partner} />
      </Panel>
    </div>
  );
}
