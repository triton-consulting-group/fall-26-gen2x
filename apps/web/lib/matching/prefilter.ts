// Narrow the partner pool to a short, ranked list before calling Claude (#62), so the slow
// dossier analysis only runs on a handful of partners however large the network grows.
//
// Two steps:
//   1. Hard checks drop clear mismatches (not approved, unavailable, can't start in time,
//      no expertise overlap, deal size far over budget). Every exclusion has a reason.
//   2. The rest are ranked and only the top SHORTLIST_SIZE go on. Ranking uses needs covered,
//      the credentials a partner's website mentions, other needs its website touches on, and words
//      the partner's profile shares with the project. What a website leaves out only lowers a partner's rank; it never rules one out.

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
  /** The partner's own description of what it does, from its application. */
  capabilities?: string | null;
  availability: string | null;
  preferred_deal_size: string | null;
  status: string;
  /** Main areas read from the partner's public dossier (website). Added to expertise, never removed. */
  dossierAreas?: NeedArea[];
  /** Areas the website only mentions. They can raise a partner's rank but never qualify it. */
  dossierMentionedAreas?: NeedArea[];
  /** Credentials the partner's website mentions. Undefined when no website was read. */
  dossierCertifications?: string[];
  /** Website facts, compared with the client's project wording. */
  dossierText?: string;
};

export type ExclusionCode =
  | "not_available"
  | "cannot_start_in_time"
  | "no_expertise_overlap"
  | "no_shared_terms"
  | "no_project_detail"
  | "deal_size_too_large"
  | "already_matched"
  | "over_limit";

export type Exclusion = { code: ExclusionCode; label: string };

export type Candidate<P> = {
  partner: P;
  matchedAreas: NeedArea[];
  /** Matched areas that came only from the partner's public dossier, not its application. */
  fromDossier: NeedArea[];
  /** Short reasons this partner ranked where it did, for the admin. */
  signals: string[];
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

/** How many partners go on to Claude's dossier analysis. */
export const SHORTLIST_SIZE = 5;

/** Budget and deal size buckets, smallest first. Values match the form options. */
const SIZE_ORDER = ["under_50k", "50k_150k", "150k_500k", "500k_1m", "over_1m"];

/** A partner whose usual project is at least this many buckets above the client's budget is dropped. */
const MAX_SIZE_GAP = 2;

/** Higher sorts first when candidates tie on everything else. */
const AVAILABILITY_RANK: Record<string, number> = { now: 2, limited: 1, "1_3_months": 1 };

/** The credential a partner doing this kind of work would normally state. */
const EXPECTED_CREDENTIAL: Partial<Record<NeedArea, string>> = { preclinical: "GLP", cmc: "GMP", clinical: "GCP" };

// Rank weights. Covering a need outweighs everything else; the rest order partners that cover the same needs.
const PER_NEED = 100;
const MAIN_NEED = 50;
const CREDENTIAL_STATED = 30;
const CREDENTIAL_NOT_SEEN = -20;
const MENTIONED_ON_SITE = 15;
const PER_SHARED_TERM = 10;
const MAX_SHARED_TERMS = 4;
const PER_AVAILABILITY = 10;

export function prefilterPartners<P extends PrefilterPartner>(
  client: PrefilterClient,
  partners: readonly P[],
  { excludePartnerIds = [], limit = SHORTLIST_SIZE }: PrefilterOptions = {},
): PrefilterResult<P> {
  let { needs } = categorizeClient(client);
  const skip = new Set(excludePartnerIds);
  const notes: string[] = [];
  const projectText = [client.project_scope, client.technical_requirements].filter(Boolean).join("\n");
  const projectTerms = terms(projectText);

  if (!needs.length && client.dossierNeeds?.length) {
    needs = client.dossierNeeds;
    notes.push("The project description names no needs, so needs were read from the client's public dossier.");
  }
  // Without needs or a description there is nothing to narrow on, and sending every partner to
  // Claude is exactly what the pre-filter is for avoiding.
  const noDetail = !needs.length && !projectTerms.size;
  if (noDetail) {
    notes.push("The client hasn't described the project yet, so no partners were picked. Ask for project details before matching.");
  } else if (!needs.length) {
    notes.push("No development areas found in the project description, so partners were picked by the words their profile shares with it.");
  }

  const budget = SIZE_ORDER.indexOf(client.budget_range ?? "");
  if (budget === -1 && !noDetail) notes.push("No budget given, so deal size wasn't used to filter.");

  const approved = partners.filter((p) => p.status === "approved");
  const profiles = new Map(approved.map((p) => [p.id, terms([p.capabilities, p.dossierText].filter(Boolean).join("\n"))]));
  const distinctive = distinctiveTerms(projectTerms, [...profiles.values()]);

  const kept: Candidate<P>[] = [];
  const excluded: PrefilterResult<P>["excluded"] = [];

  // Only the approved network is matched; applications are still being reviewed.
  for (const partner of approved) {
    const reasons: Exclusion[] = [];
    const stated = partner.expertise ?? [];
    const expertise = [...stated, ...(partner.dossierAreas ?? [])];
    const matchedAreas = needs.filter((n) => expertise.includes(n));
    const fromDossier = matchedAreas.filter((a) => !stated.includes(a));
    const profile = profiles.get(partner.id)!;
    const shared = [...distinctive].filter((t) => profile.has(t));

    if (skip.has(partner.id)) reasons.push({ code: "already_matched", label: "Already matched with this client" });
    if (noDetail) reasons.push({ code: "no_project_detail", label: "The client hasn't described the project yet" });
    if (partner.availability === "not_now") reasons.push({ code: "not_available", label: "Not taking projects right now" });
    if (client.timeline === "asap" && partner.availability === "1_3_months") {
      reasons.push({ code: "cannot_start_in_time", label: "Client needs to start within a month; partner is available in 1–3 months" });
    }
    if (needs.length && !matchedAreas.length) {
      reasons.push({ code: "no_expertise_overlap", label: "No overlap between the partner's expertise and the client's needs" });
    }
    if (!needs.length && !noDetail && !shared.length) {
      reasons.push({ code: "no_shared_terms", label: "Nothing in the partner's profile relates to the project description" });
    }
    const size = SIZE_ORDER.indexOf(partner.preferred_deal_size ?? "");
    if (budget !== -1 && size !== -1 && size - budget >= MAX_SIZE_GAP) {
      reasons.push({ code: "deal_size_too_large", label: "Partner usually takes much larger projects than the client's budget" });
    }

    if (reasons.length) {
      excluded.push({ partner, reasons });
      continue;
    }

    const signals: string[] = [];
    let rank = matchedAreas.length * PER_NEED + (needs.length && matchedAreas.includes(needs[0]) ? MAIN_NEED : 0);

    // A credential the website states is a good sign. One it doesn't mention lowers the rank a
    // little, since a site can simply leave it out. With no website read, neither applies.
    const certs = partner.dossierCertifications;
    for (const area of matchedAreas) {
      const cred = EXPECTED_CREDENTIAL[area];
      if (!cred || !certs) continue;
      if (certs.includes(cred)) {
        rank += CREDENTIAL_STATED;
        signals.push(`Website mentions ${cred}`);
      } else {
        rank += CREDENTIAL_NOT_SEEN;
        signals.push(`Website doesn't mention ${cred}`);
      }
    }

    // Other needs the website touches on, without offering them as a main service.
    const alsoMentioned = needs.filter((n) => !matchedAreas.includes(n) && partner.dossierMentionedAreas?.includes(n));
    if (alsoMentioned.length) {
      rank += alsoMentioned.length * MENTIONED_ON_SITE;
      signals.push(`Website also mentions ${alsoMentioned.join(", ")}`);
    }

    const top = shared.slice(0, MAX_SHARED_TERMS);
    if (top.length) {
      rank += top.length * PER_SHARED_TERM;
      signals.push(`Shares terms with the project: ${top.join(", ")}`);
    }

    rank += (AVAILABILITY_RANK[partner.availability ?? ""] ?? 0) * PER_AVAILABILITY;
    if (budget !== -1 && size !== -1) rank -= Math.abs(size - budget);

    kept.push({ partner, matchedAreas, fromDossier, signals, rank });
  }

  kept.sort((a, b) => b.rank - a.rank || a.partner.company_name.localeCompare(b.partner.company_name));

  for (const cut of kept.slice(limit)) {
    excluded.push({ partner: cut.partner, reasons: [{ code: "over_limit", label: `Ranked below the top ${limit}` }] });
  }

  return { needs, candidates: kept.slice(0, limit), excluded, notes };
}

/** Words too common in this domain to say anything about fit. */
const STOPWORDS = new Set(
  (
    "the and for with from into that this then than our your their its are was were will would can could should " +
    "have has had not but all any each per via also more most other such who what when where which while about " +
    "need needs needed looking want help support including include based new full top using use plus well " +
    "company companies partner partners client clients project projects program service services provide provides " +
    "offering offer offers team teams work works working study studies development develop data year years " +
    "experience experienced industry leading global world solutions solution across range wide end pre non post"
  ).split(" "),
);

/** Lowercased content words, lightly singularised. */
export function terms(text: string) {
  const out = new Set<string>();
  for (const raw of text.toLowerCase().match(/[a-z][a-z0-9]+/g) ?? []) {
    if (raw.length < 3 || STOPWORDS.has(raw)) continue;
    const word = raw.length > 4 && raw.endsWith("ies") ? raw.slice(0, -3) + "y" : raw.length > 4 && /[^s]s$/.test(raw) ? raw.slice(0, -1) : raw;
    if (!STOPWORDS.has(word)) out.add(word);
  }
  return out;
}

/** Project words that appear in at most half of the partner profiles, so they tell partners apart. */
function distinctiveTerms(project: Set<string>, profiles: Set<string>[]) {
  const cap = Math.max(1, Math.floor(profiles.length / 2));
  return new Set([...project].filter((t) => profiles.filter((p) => p.has(t)).length <= cap));
}
