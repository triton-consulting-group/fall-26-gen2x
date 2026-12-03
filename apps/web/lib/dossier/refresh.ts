// Run every enabled public lookup for one company and work out what to store. Sources run in
// parallel and fail independently: a slow site search keeps that source's old facts and still
// refreshes the website. Facts an admin edited or hid are never replaced or re-added.

import { clinicalTrialFacts } from "./clinicaltrials.ts";
import { deviceClearanceFacts } from "./openfda.ts";
import { publicationFactsFor } from "./pubmed.ts";
import { siteSearchFacts } from "./site-search.ts";
import { activeSources, DEFAULT_SOURCES, type SourceConfig, type SourceKind } from "./sources.ts";
import type { CompanyType, DossierFact, DossierSource, FactInput } from "./types.ts";
import { websiteFacts } from "./website.ts";

export type DossierCompany = { id: string; company_name: string; website: string | null };

export type SourceResult = { source: DossierSource; ok: true; facts: FactInput[] } | { source: DossierSource; ok: false; error: string };

/** `avoid` holds website facts an admin hid, so the summary leaves them out. */
type Lookup = (company: DossierCompany, type: CompanyType, source: SourceConfig, avoid: string[]) => Promise<FactInput[]>;

/** How each kind of source is looked up. Built-in lookups store facts under their own key. */
export const LOOKUPS: Record<SourceKind, Lookup> = {
  website: (c, t, s, avoid) => withKey(websiteFacts(c.company_name, t, c.website!, avoid), s),
  clinicaltrials: (c, _t, s) => withKey(clinicalTrialFacts(c.company_name), s),
  openfda: (c, _t, s) => withKey(deviceClearanceFacts(c.company_name), s),
  pubmed: (c, _t, s) => withKey(publicationFactsFor(c.company_name), s),
  site_search: (c, t, s) => siteSearchFacts(c.company_name, t, c.website, s),
};

async function withKey(facts: Promise<FactInput[]>, source: SourceConfig) {
  return (await facts).map((f) => ({ ...f, source: source.key }));
}

export async function runLookups(
  company: DossierCompany,
  type: CompanyType,
  avoid: string[] = [],
  sources: readonly SourceConfig[] = DEFAULT_SOURCES,
): Promise<SourceResult[]> {
  return Promise.all(
    activeSources(sources, type).map(async (source): Promise<SourceResult> => {
      if (source.kind === "website" && !company.website) return { source: source.key, ok: false, error: "No website on file" };
      try {
        return { source: source.key, ok: true, facts: await LOOKUPS[source.kind](company, type, source, avoid) };
      } catch (error) {
        return { source: source.key, ok: false, error: (error as Error).message || "Lookup failed" };
      }
    }),
  );
}

/**
 * What to change in dossier_facts after a run: for each source that answered, drop its old
 * public facts and add the new ones; facts from sources that were turned off go too. Facts an
 * admin edited or hid are kept, and a new fact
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

export function planRefresh(existing: readonly StoredFact[], results: readonly SourceResult[], activeKeys?: ReadonlySet<string>) {
  const answered = new Set(results.filter((r) => r.ok).map((r) => r.source));
  const pinned = existing.filter((f) => f.edited || f.hidden);
  // Unedited facts go when their source answered (they are replaced) or has been turned off.
  const turnedOff = (f: StoredFact) => activeKeys !== undefined && f.source !== "manual" && !activeKeys.has(f.source);
  const remove = existing
    .filter((f) => f.kind === "public" && !f.edited && !f.hidden && (answered.has(f.source) || turnedOff(f)))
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
