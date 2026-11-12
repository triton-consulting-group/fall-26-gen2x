// ClinicalTrials.gov (API v2): trials a client sponsors, with phase, condition and status.
// Docs: https://clinicaltrials.gov/data-api/api

import { fetchJson } from "./fetch.ts";
import { sameCompany, searchName } from "./names.ts";
import type { FactInput } from "./types.ts";

const FIELDS = [
  "protocolSection.identificationModule.nctId",
  "protocolSection.identificationModule.briefTitle",
  "protocolSection.statusModule.overallStatus",
  "protocolSection.statusModule.startDateStruct",
  "protocolSection.sponsorCollaboratorsModule.leadSponsor",
  "protocolSection.conditionsModule.conditions",
  "protocolSection.designModule.phases",
  "protocolSection.armsInterventionsModule.interventions",
].join(",");

export type CtgStudy = {
  protocolSection?: {
    identificationModule?: { nctId?: string; briefTitle?: string };
    statusModule?: { overallStatus?: string; startDateStruct?: { date?: string } };
    sponsorCollaboratorsModule?: { leadSponsor?: { name?: string } };
    conditionsModule?: { conditions?: string[] };
    designModule?: { phases?: string[] };
    armsInterventionsModule?: { interventions?: { type?: string; name?: string }[] };
  };
};

const PHASE_LABELS: Record<string, string> = {
  EARLY_PHASE1: "Early Phase 1",
  PHASE1: "Phase 1",
  PHASE2: "Phase 2",
  PHASE3: "Phase 3",
  PHASE4: "Phase 4",
  NA: "Not phased",
};

const title = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, " ");

/** "2022-03" or "2022-03-17" → a date Postgres accepts. */
export function toDate(value: string | undefined | null) {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  if (/^\d{4}-\d{2}$/.test(value)) return `${value}-01`;
  if (/^\d{4}$/.test(value)) return `${value}-01-01`;
  return null;
}

export function trialFacts(companyName: string, studies: CtgStudy[]): FactInput[] {
  const facts: FactInput[] = [];
  for (const study of studies) {
    const p = study.protocolSection;
    const nctId = p?.identificationModule?.nctId;
    const sponsor = p?.sponsorCollaboratorsModule?.leadSponsor?.name;
    if (!nctId || !sameCompany(sponsor, companyName)) continue;

    const phases = (p?.designModule?.phases ?? []).map((ph) => PHASE_LABELS[ph] ?? ph);
    const conditions = p?.conditionsModule?.conditions ?? [];
    const status = p?.statusModule?.overallStatus;
    const interventions = (p?.armsInterventionsModule?.interventions ?? [])
      .filter((i) => i.name && !/placebo/i.test(i.name))
      .map((i) => ({ type: i.type ?? null, name: i.name! }));

    const parts = [
      phases.length ? phases.join("/") : null,
      conditions.length ? conditions.slice(0, 3).join(", ") : null,
      interventions.length ? interventions.map((i) => i.name).slice(0, 2).join(", ") : null,
      status ? title(status) : null,
    ].filter(Boolean);

    facts.push({
      source: "clinicaltrials",
      category: "trial",
      fact: `${parts.join(" · ")} — ${p?.identificationModule?.briefTitle ?? nctId}`,
      source_url: `https://clinicaltrials.gov/study/${nctId}`,
      source_date: toDate(p?.statusModule?.startDateStruct?.date),
      data: { nct_id: nctId, phases, conditions, status: status ?? null, interventions, sponsor },
    });
  }
  return facts;
}

export async function clinicalTrialFacts(companyName: string, max = 15): Promise<FactInput[]> {
  const params = new URLSearchParams({
    "query.spons": searchName(companyName),
    pageSize: String(Math.min(max * 2, 50)),
    sort: "LastUpdatePostDate:desc",
    fields: FIELDS,
  });
  const res = await fetchJson<{ studies?: CtgStudy[] }>(`https://clinicaltrials.gov/api/v2/studies?${params}`);
  return trialFacts(companyName, res?.studies ?? []).slice(0, max);
}
