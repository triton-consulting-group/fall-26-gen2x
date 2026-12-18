import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { updateClientAction } from "@/app/admin/actions";
import { FollowUpLink } from "@/app/components/admin/follow-up-link";
import { IntakeChecks } from "@/app/components/admin/intake";
import { DossierPanel } from "@/app/components/admin/dossier";
import { ClientSummary, MatchReview } from "@/app/components/admin/match-review";
import { ClientForm } from "@/app/components/admin/record-forms";
import { RunMatching } from "@/app/components/admin/run-matching";
import { PrivateNotes } from "@/app/components/admin/private-notes";
import { PartnerShortlist } from "@/app/components/admin/shortlist";
import { BackLink, clientStatusTone, formatDate, PageHeader, Panel, Pill, Tabs } from "@/app/components/admin/ui";
import { listPrivateNotes } from "@/lib/admin/private-notes-store";
import { getClient, listPartners } from "@/lib/admin/queries";
import { CLIENT_STATUSES, labelFor } from "@/lib/admin/schema";
import { INDUSTRY_OPTIONS } from "@/lib/forms/client-intake";
import { dossierAreas, dossierProfile } from "@/lib/dossier/areas";
import { getSources } from "@/lib/dossier/source-store";
import { activeFacts } from "@/lib/dossier/sources";
import { getDossier, getDossiers } from "@/lib/dossier/store";
import { categorizeClient } from "@/lib/intake/categorize";
import { prefilterPartners } from "@/lib/matching/prefilter";

export const metadata: Metadata = {
  title: "Client | Match.Bio",
};

const TABS = ["matching", "research", "details"] as const;
type Tab = (typeof TABS)[number];

export default async function ClientDetailPage({ params, searchParams }: PageProps<"/admin/clients/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const tab: Tab = TABS.includes(query.tab as Tab) ? (query.tab as Tab) : "matching";
  const [{ client, matches, introducedMatchIds, duplicates }, partners, notes, allFacts, partnerDossiers, sources] = await Promise.all([
    getClient(id),
    listPartners(),
    listPrivateNotes("client", id),
    getDossier("client", id),
    getDossiers("partner"),
    getSources(),
  ]);
  if (!client) notFound();
  const categories = categorizeClient(client);
  // Only sources an admin has turned on count, here and in the pre-filter.
  const dossier = activeFacts(allFacts, sources, "client");
  // Public facts fill gaps in the forms and rank the shortlist. Private notes stay out of that pass.
  const publicDossier = dossier.filter((fact) => fact.kind === "public");
  const shortlist = prefilterPartners(
    { ...client, dossierNeeds: dossierAreas(publicDossier) },
    partners.map((p) => {
      const profile = dossierProfile(activeFacts(partnerDossiers.get(p.id) ?? [], sources, "partner").filter((fact) => fact.kind === "public"));
      return { ...p, dossierAreas: profile.areas, dossierMentionedAreas: profile.mentionedAreas, dossierCertifications: profile.certifications, dossierText: profile.text };
    }),
    { excludePartnerIds: matches.map((m) => m.partner_id) },
  );
  const href = (t: Tab) => (t === "matching" ? `/admin/clients/${id}` : `/admin/clients/${id}?tab=${t}`);
  const toReview = matches.filter((m) => m.status === "suggested").length;

  return (
    <div className="flex flex-col gap-5">
      <BackLink href="/admin/clients">Clients</BackLink>
      <PageHeader
        title={client.company_name}
        badge={<Pill tone={clientStatusTone[client.status] ?? "neutral"}>{labelFor(CLIENT_STATUSES, client.status)}</Pill>}
        subtitle={
          <>
            {labelFor(INDUSTRY_OPTIONS, client.industry)} · {client.contact_name} ·{" "}
            <a href={`mailto:${client.email}`} className="hover:underline">
              {client.email}
            </a>{" "}
            · received {formatDate(client.created_at)}
          </>
        }
      />
      <IntakeChecks kind="client" duplicates={duplicates} email={client.email} />
      <FollowUpLink path="/work-with-us/project-details" token={client.detail_token} source={client.source} />
      <ClientSummary
        categories={categories}
        projectScope={client.project_scope}
        technicalRequirements={client.technical_requirements}
        budgetRange={client.budget_range}
        timeline={client.timeline}
      />

      <Tabs
        active={tab}
        tabs={[
          { key: "matching", label: toReview ? `Matches (${toReview} to review)` : "Matches", href: href("matching"), count: toReview ? undefined : matches.length },
          { key: "research", label: "Research", href: href("research"), count: publicDossier.filter((f) => !f.hidden).length + notes.length },
          { key: "details", label: "Edit details", href: href("details") },
        ]}
      />

      {tab === "matching" ? (
        <div className="flex flex-col gap-5">
          <MatchReview matches={matches} introducedMatchIds={introducedMatchIds} />
          <RunMatching clientId={client.id} hasMatches={matches.length > 0} />
          <PartnerShortlist result={shortlist} />
        </div>
      ) : null}

      {tab === "research" ? (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <DossierPanel type="client" company={client} facts={dossier} sources={sources} />
          <PrivateNotes type="client" companyId={client.id} notes={notes} />
        </div>
      ) : null}

      {tab === "details" ? (
        <Panel className="max-w-3xl">
          <ClientForm action={updateClientAction.bind(null, client.id)} client={client} />
        </Panel>
      ) : null}
    </div>
  );
}
