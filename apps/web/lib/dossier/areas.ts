// Read what the pre-filter needs out of a dossier: development areas (main and only mentioned), the quality credentials
// a website mentions, and the website's text (plus articles from admin-added news sites) for comparing with a client's project.
// Website summaries carry the areas Claude (or the keyword fallback) found; an active trial
// means a client is doing clinical work now.

import type { NeedArea } from "../intake/categorize.ts";
import { findCertifications } from "./html.ts";
import type { DossierFact } from "./types.ts";

const AREAS = new Set<NeedArea>(["discovery", "preclinical", "cmc", "clinical", "regulatory", "quality", "business_development", "commercial"]);

const ACTIVE_TRIAL = new Set(["RECRUITING", "NOT_YET_RECRUITING", "ACTIVE_NOT_RECRUITING", "ENROLLING_BY_INVITATION"]);

type Fact = Pick<DossierFact, "source" | "category" | "fact" | "data"> & { hidden?: boolean };
type AreaFact = Pick<DossierFact, "category" | "data"> & { hidden?: boolean };

export function dossierAreas(facts: readonly AreaFact[]): NeedArea[] {
  const found = new Set<NeedArea>();
  for (const f of facts) {
    if (f.hidden) continue;
    if (f.category === "summary" && Array.isArray(f.data?.areas)) {
      for (const a of f.data.areas) if (AREAS.has(a as NeedArea)) found.add(a as NeedArea);
    }
    if (f.category === "trial" && ACTIVE_TRIAL.has(String(f.data?.status ?? ""))) found.add("clinical");
  }
  return [...found];
}

/** Areas the website touches on without offering them as a main service. Never used as expertise. */
export function dossierMentionedAreas(facts: readonly AreaFact[]): NeedArea[] {
  const found = new Set<NeedArea>();
  for (const f of facts) {
    if (f.hidden) continue;
    if (f.category === "summary" && Array.isArray(f.data?.mentioned_areas)) {
      for (const a of f.data.mentioned_areas) if (AREAS.has(a as NeedArea)) found.add(a as NeedArea);
    }
  }
  const main = dossierAreas(facts);
  return [...found].filter((a) => !main.includes(a));
}

export type DossierProfile = {
  /** Main offerings (partner) or clear needs (client). */
  areas: NeedArea[];
  mentionedAreas: NeedArea[];
  /** Credentials the website mentions. Undefined when there are no website or hand-added facts to check, so a missing one means nothing. */
  certifications: string[] | undefined;
  /** Website, hand-added and news-site facts, for comparing wording with a client's project. */
  text: string;
};

export function dossierProfile(facts: readonly Fact[]): DossierProfile {
  // Facts an admin hid don't count for anything.
  const shown = facts.filter((f) => !f.hidden);
  const site = shown.filter((f) => f.source === "website" || f.source === "manual");
  // Articles from admin-added sites only add words to compare. They never set areas or credentials:
  // news about a company is a weaker signal than what it says it does.
  const articles = shown.filter((f) => f.category === "article");
  const text = [...site, ...articles].map((f) => f.fact).join("\n");
  const siteText = site.map((f) => f.fact).join("\n");
  return { areas: dossierAreas(facts), mentionedAreas: dossierMentionedAreas(facts), certifications: site.length ? findCertifications(siteText) : undefined, text };
}
