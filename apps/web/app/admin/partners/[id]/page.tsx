import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { setPartnerStatusAction, updatePartnerAction } from "@/app/admin/actions";
import { DossierPanel } from "@/app/components/admin/dossier";
import { FollowUpLink } from "@/app/components/admin/follow-up-link";
import { IntakeChecks } from "@/app/components/admin/intake";
import { PrivateNotes } from "@/app/components/admin/private-notes";
import { PartnerForm } from "@/app/components/admin/record-forms";
import { StatusButton } from "@/app/components/admin/status-button";
import { BackLink, formatDate, matchStatusTone, PageHeader, Panel, partnerStatusTone, Pill, Rating, Stat, Tabs } from "@/app/components/admin/ui";
import { listPrivateNotes } from "@/lib/admin/private-notes-store";
import { getPartner } from "@/lib/admin/queries";
import { getSources } from "@/lib/dossier/source-store";
import { activeFacts } from "@/lib/dossier/sources";
import { getDossier } from "@/lib/dossier/store";
import { labelFor, MATCH_STATUSES, PARTNER_STATUSES } from "@/lib/admin/schema";
import { AVAILABILITY_OPTIONS, EXPERTISE_OPTIONS, GEOGRAPHIC_FOCUS_OPTIONS } from "@/lib/forms/partner-application";

export const metadata: Metadata = {
  title: "Partner | Match.Bio",
};

const TABS = ["research", "matches", "details"] as const;
type Tab = (typeof TABS)[number];

export default async function PartnerDetailPage({ params, searchParams }: PageProps<"/admin/partners/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const tab: Tab = TABS.includes(query.tab as Tab) ? (query.tab as Tab) : "research";
  const [{ partner, matches, duplicates }, notes, allFacts, sources] = await Promise.all([
    getPartner(id),
    listPrivateNotes("partner", id),
    getDossier("partner", id),
    getSources(),
  ]);
  if (!partner) notFound();
  const dossier = activeFacts(allFacts, sources, "partner");
  const href = (t: Tab) => (t === "research" ? `/admin/partners/${id}` : `/admin/partners/${id}?tab=${t}`);
  const undecided = partner.status === "pending" || partner.status === "reviewing";

  return (
    <div className="flex flex-col gap-5">
      <BackLink href="/admin/partners">Partners</BackLink>
      <PageHeader
        title={partner.company_name}
        badge={<Pill tone={partnerStatusTone[partner.status] ?? "neutral"}>{labelFor(PARTNER_STATUSES, partner.status)}</Pill>}
        subtitle={
          <>
            {partner.contact_name} ·{" "}
            <a href={`mailto:${partner.email}`} className="hover:underline">
              {partner.email}
            </a>{" "}
            · applied {formatDate(partner.created_at)}
          </>
        }
        action={
          undecided ? (
            <>
              <StatusButton action={setPartnerStatusAction} id={partner.id} status="rejected" label="Reject" />
              <StatusButton action={setPartnerStatusAction} id={partner.id} status="approved" label="Approve" primary />
            </>
          ) : null
        }
      />
      <IntakeChecks kind="partner" duplicates={duplicates} email={partner.email} />
      <FollowUpLink path="/partner-with-us" token={partner.detail_token} source={partner.source} />

      <Panel className="px-5 py-4">
        <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <Stat label="Expertise">
            {partner.expertise?.length ? (
              <span className="flex flex-wrap gap-1.5">
                {partner.expertise.map((a) => (
                  <Pill key={a} tone="info">
                    {labelFor(EXPERTISE_OPTIONS, a)}
                  </Pill>
                ))}
              </span>
            ) : null}
          </Stat>
          <Stat label="Availability">{labelFor(AVAILABILITY_OPTIONS, partner.availability)}</Stat>
          <Stat label="Region">{labelFor(GEOGRAPHIC_FOCUS_OPTIONS, partner.geographic_focus)}</Stat>
          <div className="sm:col-span-3">
            <Stat label="Gen2X rating">
              <Rating value={partner.rating} />
              {partner.rating_note ? <span className="ml-2 text-[#6d7885]">· {partner.rating_note}</span> : null}
              {!partner.rating ? (
                <Link href={`/admin/partners/${partner.id}?tab=details`} className="ml-2 text-[#0b7377] hover:underline">
                  Add a rating
                </Link>
              ) : null}
            </Stat>
          </div>
          {partner.capabilities ? (
            <div className="sm:col-span-3">
              <Stat label="Capabilities">
                <span className="block max-w-prose whitespace-pre-line">{partner.capabilities}</span>
              </Stat>
            </div>
          ) : null}
          {partner.previous_engagements ? (
            <div className="sm:col-span-3">
              <Stat label="Previous engagements">
                <span className="block max-w-prose whitespace-pre-line">{partner.previous_engagements}</span>
              </Stat>
            </div>
          ) : null}
        </dl>
      </Panel>

      <Tabs
        active={tab}
        tabs={[
          { key: "research", label: "Research", href: href("research"), count: dossier.filter((f) => f.kind === "public" && !f.hidden).length + notes.length },
          { key: "matches", label: "Matched clients", href: href("matches"), count: matches.length },
          { key: "details", label: "Edit details", href: href("details") },
        ]}
      />

      {tab === "research" ? (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <DossierPanel type="partner" company={partner} facts={dossier} sources={sources} />
          <PrivateNotes type="partner" companyId={partner.id} notes={notes} />
        </div>
      ) : null}

      {tab === "matches" ? (
        <Panel>
          {matches.length === 0 ? (
            <p className="px-5 py-6 text-sm text-[#6d7885]">Not matched with any clients yet.</p>
          ) : (
            <ul className="divide-y divide-[#eef2f5]">
              {matches.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-4 px-5 py-3.5 text-sm">
                  {m.client ? (
                    <Link href={`/admin/clients/${m.client.id}`} className="font-medium hover:underline">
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
      ) : null}

      {tab === "details" ? (
        <Panel className="max-w-3xl">
          <PartnerForm action={updatePartnerAction.bind(null, partner.id)} partner={partner} />
        </Panel>
      ) : null}
    </div>
  );
}
