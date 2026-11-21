// Run every public lookup for one company and work out what to store. Sources run in parallel
// and fail independently: a ClinicalTrials.gov outage keeps the old trial facts and still
// refreshes the website. Facts an admin edited are never replaced.

import { clinicalTrialFacts } from "./clinicaltrials.ts";
import { deviceClearanceFacts } from "./openfda.ts";
import { publicationFactsFor } from "./pubmed.ts";
import type { CompanyType, DossierFact, DossierSource, FactInput } from "./types.ts";
import { websiteFacts } from "./website.ts";

export type DossierCompany = { id: string; company_name: string; website: string | null };

export type SourceResult = { source: DossierSource; ok: true; facts: FactInput[] } | { source: DossierSource; ok: false; error: string };

type Lookup = (company: DossierCompany, type: CompanyType) => Promise<FactInput[]>;

/** Which public sources apply to each kind of company. */
export const LOOKUPS: Record<CompanyType, Partial<Record<DossierSource, Lookup>>> = {
  client: {
    website: (c, t) => websiteFacts(c.company_name, t, c.website!),
    clinicaltrials: (c) => clinicalTrialFacts(c.company_name),
    openfda: (c) => deviceClearanceFacts(c.company_name),
    pubmed: (c) => publicationFactsFor(c.company_name),
  },
  partner: {
    website: (c, t) => websiteFacts(c.company_name, t, c.website!),
    pubmed: (c) => publicationFactsFor(c.company_name),
  },
};

export async function runLookups(company: DossierCompany, type: CompanyType): Promise<SourceResult[]> {
  const entries = Object.entries(LOOKUPS[type]) as [DossierSource, Lookup][];
  return Promise.all(
    entries.map(async ([source, lookup]): Promise<SourceResult> => {
      if (source === "website" && !company.website) return { source, ok: false, error: "No website on file" };
      try {
        return { source, ok: true, facts: await lookup(company, type) };
      } catch (error) {
        return { source, ok: false, error: (error as Error).message || "Lookup failed" };
      }
    }),
  );
}

/**
 * What to change in dossier_facts after a run: for each source that answered, drop its old
 * unedited public facts and add the new ones, skipping any the admin has since edited
 * (same page and category, or an edited summary).
 */
type StoredFact = { id: string; source: string; category: string; source_url: string | null; kind: string; edited: boolean };

export function planRefresh(existing: readonly StoredFact[], results: readonly SourceResult[]) {
  const answered = new Set(results.filter((r) => r.ok).map((r) => r.source));
  const remove = existing.filter((f) => f.kind === "public" && !f.edited && answered.has(f.source as DossierSource)).map((f) => f.id);

  const edited = existing.filter((f) => f.edited);
  const keptByAdmin = (f: FactInput) =>
    edited.some(
      (e) => e.source === f.source && e.category === f.category && (f.category === "summary" || (e.source_url !== null && e.source_url === f.source_url)),
    );
  const insert = results.flatMap((r) => (r.ok ? r.facts.filter((f) => !keptByAdmin(f)) : []));

  return { remove, insert };
}

/** True when the newest public fact is older than the refresh window (or there are none). */
export function isStale(facts: readonly Pick<DossierFact, "kind" | "fetched_at">[], days: number, now = new Date()) {
  const fetched = facts.filter((f) => f.kind === "public").map((f) => Date.parse(f.fetched_at));
  if (!fetched.length) return true;
  return now.getTime() - Math.max(...fetched) > days * 86_400_000;
}
