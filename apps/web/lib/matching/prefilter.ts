// Narrow the partner pool on hard criteria before calling Claude (#62).
// Rules are deliberately conservative: they drop clear mismatches only, so Claude still sees
// every partner that might fit. Every exclusion carries a reason an admin can read.

import { categorizeClient, type NeedArea } from "../intake/categorize.ts";

export type PrefilterClient = {
  project_scope: string | null;
  technical_requirements: string | null;
  budget_range: string | null;
  timeline: string | null;
  /** Areas read from the client's public dossier. Used only when the project description gives none. */
  dossierNeeds?: NeedArea[];
};

export type PrefilterPartner = {
  id: string;
  company_name: string;
  /** Expertise values as a list (see expertiseFromDb). */
  expertise: string[] | null;
  availability: string | null;
  preferred_deal_size: string | null;
  status: string;
  /** Areas read from the partner's public dossier (website). Added to expertise, never removed. */
  dossierAreas?: NeedArea[];
};

export type ExclusionCode = "not_available" | "cannot_start_in_time" | "no_expertise_overlap" | "deal_size_too_large" | "already_matched" | "over_limit";

export type Exclusion = { code: ExclusionCode; label: string };

export type Candidate<P> = {
  partner: P;
  matchedAreas: NeedArea[];
  /** Matched areas that came only from the partner's public dossier, not its application. */
  fromDossier: NeedArea[];
  rank: number;
};

export type PrefilterResult<P> = {
  /** What the client needs, read from the project description. */
  needs: NeedArea[];
  /** Partners to send to Claude, best first. */
  candidates: Candidate<P>[];
  /** Approved partners that were left out, with why. */
  excluded: { partner: P; reasons: Exclusion[] }[];
  /** Things worth knowing about this run, such as a skipped rule. */
  notes: string[];
};

export type PrefilterOptions = {
  /** Partners to leave out, such as those already matched with this client. */
  excludePartnerIds?: Iterable<string>;
  /** Most candidates to pass on. Keeps the Claude call small. */
  limit?: number;
};

/** Budget and deal size buckets, smallest first. Values match the form options. */
const SIZE_ORDER = ["under_50k", "50k_150k", "150k_500k", "500k_1m", "over_1m"];

/** A partner whose usual project is at least this many buckets above the client's budget is dropped. */
const MAX_SIZE_GAP = 2;

const DEFAULT_LIMIT = 10;

/** Higher sorts first when candidates tie on expertise. */
const AVAILABILITY_RANK: Record<string, number> = { now: 2, limited: 1, "1_3_months": 1 };

export function prefilterPartners<P extends PrefilterPartner>(
  client: PrefilterClient,
  partners: readonly P[],
  { excludePartnerIds = [], limit = DEFAULT_LIMIT }: PrefilterOptions = {},
): PrefilterResult<P> {
  let { needs } = categorizeClient(client);
  const skip = new Set(excludePartnerIds);
  const notes: string[] = [];
  if (!needs.length && client.dossierNeeds?.length) {
    needs = client.dossierNeeds;
    notes.push("The project description names no needs, so needs were read from the client's public dossier.");
  } else if (!needs.length) {
    notes.push("No needs found in the project description, so expertise wasn't used to filter.");
  }

  const budget = SIZE_ORDER.indexOf(client.budget_range ?? "");
  if (budget === -1) notes.push("No budget given, so deal size wasn't used to filter.");

  const kept: Candidate<P>[] = [];
  const excluded: PrefilterResult<P>["excluded"] = [];

  for (const partner of partners) {
    // Only the approved network is matched; applications are still being reviewed.
    if (partner.status !== "approved") continue;

    const reasons: Exclusion[] = [];
    const stated = partner.expertise ?? [];
    const expertise = [...stated, ...(partner.dossierAreas ?? [])];
    const matchedAreas = needs.filter((n) => expertise.includes(n));
    const fromDossier = matchedAreas.filter((a) => !stated.includes(a));

    if (skip.has(partner.id)) reasons.push({ code: "already_matched", label: "Already matched with this client" });
    if (partner.availability === "not_now") reasons.push({ code: "not_available", label: "Not taking projects right now" });
    if (client.timeline === "asap" && partner.availability === "1_3_months") {
      reasons.push({ code: "cannot_start_in_time", label: "Client needs to start within a month; partner is available in 1–3 months" });
    }
    if (needs.length && !matchedAreas.length) {
      reasons.push({ code: "no_expertise_overlap", label: "No overlap between the partner's expertise and the client's needs" });
    }
    const size = SIZE_ORDER.indexOf(partner.preferred_deal_size ?? "");
    if (budget !== -1 && size !== -1 && size - budget >= MAX_SIZE_GAP) {
      reasons.push({ code: "deal_size_too_large", label: "Partner usually takes much larger projects than the client's budget" });
    }

    if (reasons.length) {
      excluded.push({ partner, reasons });
      continue;
    }

    // Covering more of the needs counts most, covering the main need breaks ties,
    // then sooner availability and a closer deal size.
    const rank =
      matchedAreas.length * 100 +
      (needs.length && matchedAreas.includes(needs[0]) ? 50 : 0) +
      (AVAILABILITY_RANK[partner.availability ?? ""] ?? 0) * 10 -
      (budget !== -1 && size !== -1 ? Math.abs(size - budget) : 0);
    kept.push({ partner, matchedAreas, fromDossier, rank });
  }

  kept.sort((a, b) => b.rank - a.rank || a.partner.company_name.localeCompare(b.partner.company_name));

  for (const cut of kept.slice(limit)) {
    excluded.push({ partner: cut.partner, reasons: [{ code: "over_limit", label: `Ranked below the top ${limit}` }] });
  }

  return { needs, candidates: kept.slice(0, limit), excluded, notes };
}
