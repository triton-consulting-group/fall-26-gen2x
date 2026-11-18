// Run every public lookup for one company and work out what to store. Sources run in parallel
// and fail independently: a ClinicalTrials.gov outage keeps the old trial facts and still
// refreshes the website. Facts an admin edited or hid are never replaced or re-added.

import { clinicalTrialFacts } from "./clinicaltrials.ts";
import { deviceClearanceFacts } from "./openfda.ts";
import { publicationFactsFor } from "./pubmed.ts";
import type { CompanyType, DossierFact, DossierSource, FactInput } from "./types.ts";
import { websiteFacts } from "./website.ts";

export type DossierCompany = { id: string; company_name: string; website: string | null };

export type SourceResult = { source: DossierSource; ok: true; facts: FactInput[] } | { source: DossierSource; ok: false; error: string };

/** `avoid` holds website facts an admin hid, so the summary leaves them out. */
type Lookup = (company: DossierCompany, type: CompanyType, avoid: string[]) => Promise<FactInput[]>;

/** Which public sources apply to each kind of company. */
export const LOOKUPS: Record<CompanyType, Partial<Record<DossierSource, Lookup>>> = {
  client: {
    website: (c, t, avoid) => websiteFacts(c.company_name, t, c.website!, avoid),
    clinicaltrials: (c) => clinicalTrialFacts(c.company_name),
    openfda: (c) => deviceClearanceFacts(c.company_name),
    pubmed: (c) => publicationFactsFor(c.company_name),
  },
  partner: {
    website: (c, t, avoid) => websiteFacts(c.company_name, t, c.website!, avoid),
    pubmed: (c) => publicationFactsFor(c.company_name),
  },
};

export async function runLookups(company: DossierCompany, type: CompanyType, avoid: string[] = []): Promise<SourceResult[]> {
  const entries = Object.entries(LOOKUPS[type]) as [DossierSource, Lookup][];
  return Promise.all(
    entries.map(async ([source, lookup]): Promise<SourceResult> => {
      if (source === "website" && !company.website) return { source, ok: false, error: "No website on file" };
      try {
        return { source, ok: true, facts: await lookup(company, type, avoid) };
      } catch (error) {
        return { source, ok: false, error: (error as Error).message || "Lookup failed" };
      }
    }),
  );
}

/**
 * What to change in dossier_facts after a run: for each source that answered, drop its old
 * public facts and add the new ones. Facts an admin edited or hid are kept, and a new fact
 * that is the same item as one of them is skipped, so a hidden fact doesn't come back.
 */
export type StoredFact = {
  id: string;
  source: string;
  category: string;
  fact: string;
  source_url: string | null;
  kind: string;
  edited: boolean;
  hidden?: boolean;
};

export function planRefresh(existing: readonly StoredFact[], results: readonly SourceResult[]) {
  const answered = new Set(results.filter((r) => r.ok).map((r) => r.source));
  const pinned = existing.filter((f) => f.edited || f.hidden);
  const remove = existing
    .filter((f) => f.kind === "public" && !f.edited && !f.hidden && answered.has(f.source as DossierSource))
    .map((f) => f.id);
  const insert = results.flatMap((r) => (r.ok ? r.facts.filter((f) => !pinned.some((p) => sameItem(p, f))) : []));
  return { remove, insert };
}

/**
 * Whether a fetched fact is the same item as a stored one. Trials, clearances and papers have
 * their own link. Website facts share a page link and are reworded on every refresh, so they
 * are compared by wording. There is one summary per company.
 */
export function sameItem(stored: Pick<StoredFact, "source" | "category" | "fact" | "source_url">, fresh: FactInput) {
  if (stored.source !== fresh.source || stored.category !== fresh.category) return false;
  if (fresh.category === "summary") return true;
  if (fresh.source === "website") return similarWording(stored.fact, fresh.fact);
  return stored.source_url !== null && stored.source_url === fresh.source_url;
}

const words = (text: string) => new Set(text.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []);

/** Half or more of the words in common, or the shorter one almost entirely inside the longer. */
export function similarWording(a: string, b: string) {
  const x = words(a);
  const y = words(b);
  if (!x.size || !y.size) return a.trim().toLowerCase() === b.trim().toLowerCase();
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared / (x.size + y.size - shared) >= 0.5 || shared / Math.min(x.size, y.size) >= 0.8;
}

/** True when the newest public fact is older than the refresh window (or there are none). */
export function isStale(facts: readonly Pick<DossierFact, "kind" | "fetched_at">[], days: number, now = new Date()) {
  const fetched = facts.filter((f) => f.kind === "public").map((f) => Date.parse(f.fetched_at));
  if (!fetched.length) return true;
  return now.getTime() - Math.max(...fetched) > days * 86_400_000;
}
