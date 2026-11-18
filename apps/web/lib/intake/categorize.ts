// Sort a client's project into the same areas partners pick on their application
// (EXPERTISE_OPTIONS in lib/forms/partner-application.ts), so the matching engine can compare
// what a client needs with what a partner offers before calling Claude (#62).
// Keyword rules only: fast, free, and easy to check by hand. Claude does the real judging later.

export type NeedArea =
  | "discovery"
  | "preclinical"
  | "cmc"
  | "clinical"
  | "regulatory"
  | "quality"
  | "business_development"
  | "commercial";

/** Phrases that point to each area. Matched case-insensitively on word boundaries. */
const AREA_TERMS: Record<NeedArea, string[]> = {
  discovery: [
    "target validation",
    "target identification",
    "hit-to-lead",
    "hit to lead",
    "lead optimization",
    "medicinal chemistry",
    "med chem",
    "phage display",
    "yeast display",
    "antibody discovery",
    "drug discovery",
    "screening",
    "hts",
    "binders",
    "sar",
    "assay development",
    "library",
    "libraries",
  ],
  preclinical: [
    "preclinical",
    "pre-clinical",
    "nonclinical",
    "non-clinical",
    "safety assessment",
    "ind-enabling",
    "toxicology",
    "tox",
    "glp",
    "pharmacokinetic",
    "pharmacokinetics",
    "pk",
    "adme",
    "dmpk",
    "bioavailability",
    "in vivo",
    "rodent",
    "non-rodent",
    "safety pharmacology",
    "repeat dose",
  ],
  cmc: [
    "cmc",
    "manufacturing",
    "process development",
    "scale-up",
    "scale up",
    "formulation",
    "reformulation",
    "gmp",
    "cdmo",
    "fill-finish",
    "fill finish",
    "analytical method",
    "release testing",
    "stability",
    "potency assay",
  ],
  clinical: [
    "clinical trial",
    "clinical trials",
    "clinical study",
    "clinical validation",
    "phase i",
    "phase ii",
    "phase iii",
    "phase 1",
    "phase 2",
    "phase 3",
    "first-in-human",
    "patient recruitment",
    "enrollment",
    "clinical sites",
    "sites",
  ],
  regulatory: [
    "regulatory",
    "fda",
    "ema",
    "ind",
    "pre-ind",
    "nda",
    "bla",
    "505(b)(2)",
    "510(k)",
    "pma",
    "de novo",
    "submission",
    "submissions",
  ],
  quality: ["quality", "gxp", "qa", "audit", "audits", "compliance", "capa", "iso 13485", "validation master plan"],
  business_development: [
    "licensing",
    "out-licensing",
    "in-licensing",
    "partnering",
    "business development",
    "due diligence",
    "m&a",
    "fundraising",
  ],
  commercial: ["market access", "commercialization", "commercial launch", "launch", "pricing", "reimbursement", "payer", "go-to-market"],
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * One regex per area. Lookarounds instead of \b so terms like "505(b)(2)" still match.
 * The "-enabling" guard keeps "IND-enabling" (preclinical work) from also counting as an IND filing.
 */
const AREA_PATTERNS = Object.fromEntries(
  Object.entries(AREA_TERMS).map(([area, terms]) => [
    area,
    new RegExp(`(?<![a-z0-9-])(${terms.map(escape).join("|")})(?![a-z0-9]|[- ]enabling)`, "gi"),
  ]),
) as Record<NeedArea, RegExp>;

export type ClientCategories = {
  /** Areas the project touches, most-mentioned first. */
  needs: NeedArea[];
  /** The phrases that triggered each area, for showing why. */
  evidence: Partial<Record<NeedArea, string[]>>;
};

export function categorizeClient(client: { project_scope?: string | null; technical_requirements?: string | null }): ClientCategories {
  const text = [client.project_scope, client.technical_requirements].filter(Boolean).join("\n");

  const counts: [NeedArea, number][] = [];
  const evidence: ClientCategories["evidence"] = {};
  for (const area of Object.keys(AREA_PATTERNS) as NeedArea[]) {
    const hits = [...text.matchAll(AREA_PATTERNS[area])].map((m) => m[1].toLowerCase());
    if (hits.length) {
      counts.push([area, hits.length]);
      evidence[area] = [...new Set(hits)];
    }
  }
  counts.sort((a, b) => b[1] - a[1]);
  return { needs: counts.map(([area]) => area), evidence };
}
