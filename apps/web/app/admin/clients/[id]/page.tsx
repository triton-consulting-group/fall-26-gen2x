import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createIntroductionAction, setMatchStatusAction, updateClientAction } from "@/app/admin/actions";
import { IntakeChecks } from "@/app/components/admin/intake";
import { ClientForm } from "@/app/components/admin/record-forms";
import { PartnerShortlist } from "@/app/components/admin/shortlist";
import { StatusButton } from "@/app/components/admin/status-button";
import { BackLink, clientStatusTone, formatDate, matchStatusTone, PageHeader, Panel, Pill } from "@/app/components/admin/ui";
import { getClient, listPartners } from "@/lib/admin/queries";
import { CLIENT_STATUSES, labelFor, MATCH_STATUSES } from "@/lib/admin/schema";
import { EXPERTISE_OPTIONS } from "@/lib/forms/partner-application";
import { categorizeClient } from "@/lib/intake/categorize";
import { prefilterPartners } from "@/lib/matching/prefilter";

export const metadata: Metadata = {
  title: "Client | Match.Bio",
};

export default async function ClientDetailPage({ params }: PageProps<"/admin/clients/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [{ client, matches, introducedMatchIds, duplicates }, partners] = await Promise.all([getClient(id), listPartners()]);
  if (!client) notFound();
  const shortlist = prefilterPartners(client, partners, { excludePartnerIds: matches.map((m) => m.partner_id) });

  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <BackLink href="/admin/clients">Clients</BackLink>
      <PageHeader
        title={client.company_name}
        subtitle={
          <>
            {client.contact_name} · {client.email} · received {formatDate(client.created_at)}
          </>
        }
        action={<Pill tone={clientStatusTone[client.status] ?? "neutral"}>{labelFor(CLIENT_STATUSES, client.status)}</Pill>}
      />

      <IntakeChecks kind="client" duplicates={duplicates} email={client.email} categories={categorizeClient(client)} />

      <Panel title={`Matches (${matches.length})`}>
        {matches.length === 0 ? (
          <p className="px-5 py-4 text-sm text-[#6d7885]">
            No matches yet. They&apos;ll appear here once the matching engine runs for this client.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-[#eef2f5]">
            {matches.map((m) => (
              <li key={m.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    {m.partner ? (
                      <Link href={`/admin/partners/${m.partner.id}`} className="hover:underline">
                        {m.partner.company_name}
                      </Link>
                    ) : (
                      "Unknown partner"
                    )}
                    <Pill tone={matchStatusTone[m.status] ?? "neutral"}>{labelFor(MATCH_STATUSES, m.status)}</Pill>
                    {m.fit_score !== null ? <span className="font-normal text-[#6d7885]">Confidence {m.fit_score}</span> : null}
                  </p>
                  {m.partner?.expertise?.length ? (
                    <p className="mt-0.5 text-sm text-[#6d7885]">
                      {m.partner.expertise.map((e) => labelFor(EXPERTISE_OPTIONS, e)).join(", ")}
                    </p>
                  ) : null}
                  {m.match_rationale ? <p className="mt-2 max-w-prose text-sm text-[#3d4c5c]">{m.match_rationale}</p> : null}
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  {m.status !== "approved" ? (
                    <StatusButton action={setMatchStatusAction} id={m.id} status="approved" label="Approve" primary ariaLabel={`Approve ${m.partner?.company_name}`} />
                  ) : null}
                  {m.status !== "rejected" ? (
                    <StatusButton action={setMatchStatusAction} id={m.id} status="rejected" label="Reject" ariaLabel={`Reject ${m.partner?.company_name}`} />
                  ) : null}
                  {m.status === "approved" && !introducedMatchIds.has(m.id) ? (
                    <StatusButton action={createIntroductionAction} id={m.id} idField="match_id" label="Start intro" />
                  ) : null}
                  {introducedMatchIds.has(m.id) ? (
                    <Link href="/admin/intros" className="self-center text-sm text-[#3d6c96] hover:underline">
                      Intro started →
                    </Link>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <PartnerShortlist result={shortlist} />

      <Panel title="Client details">
        <ClientForm action={updateClientAction.bind(null, client.id)} client={client} />
      </Panel>
    </div>
  );
}
