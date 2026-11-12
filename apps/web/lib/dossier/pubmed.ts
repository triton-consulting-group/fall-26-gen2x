// PubMed (NCBI E-utilities): recent papers with an author affiliated with the company.
// Docs: https://www.ncbi.nlm.nih.gov/books/NBK25499/

import { fetchJson } from "./fetch.ts";
import { searchName } from "./names.ts";
import type { FactInput } from "./types.ts";

const EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";

export type PubmedSummary = { uid: string; title?: string; source?: string; pubdate?: string; sortpubdate?: string };

// NCBI allows 3 requests a second without an API key. Space calls out across the whole process
// and retry once if we still get a 429.
let queue: Promise<unknown> = Promise.resolve();
const GAP_MS = 400;

function eutils<T>(path: string, params: Record<string, string>): Promise<T | null> {
  const url = `${EUTILS}/${path}?${new URLSearchParams(params)}`;
  const run = queue.then(async () => {
    try {
      return await fetchJson<T>(url);
    } catch (error) {
      if (!/ 429$/.test((error as Error).message)) throw error;
      await new Promise((r) => setTimeout(r, 1_500));
      return fetchJson<T>(url);
    }
  });
  queue = run.catch(() => undefined).then(() => new Promise((r) => setTimeout(r, GAP_MS)));
  return run;
}

const MONTHS: Record<string, string> = { jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06", jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12" };

/** PubMed dates look like "2026 Mar 23", "2025 Nov" or "2024". */
export function pubmedDate(value: string | undefined) {
  const m = value?.match(/^(\d{4})(?:\s+([A-Za-z]{3}))?(?:\s+(\d{1,2}))?/);
  if (!m) return null;
  const month = m[2] ? MONTHS[m[2].toLowerCase()] : undefined;
  return `${m[1]}-${month ?? "01"}-${month && m[3] ? m[3].padStart(2, "0") : "01"}`;
}

export function publicationFacts(summaries: PubmedSummary[]): FactInput[] {
  return summaries
    .filter((s) => s.uid && s.title)
    .map((s) => ({
      source: "pubmed" as const,
      category: "publication",
      fact: `${s.title!.replace(/\.$/, "")}${s.source ? ` (${s.source})` : ""}`,
      source_url: `https://pubmed.ncbi.nlm.nih.gov/${s.uid}/`,
      source_date: pubmedDate(s.pubdate),
      data: { pmid: s.uid, journal: s.source ?? null },
    }));
}

export async function publicationFactsFor(companyName: string, max = 5): Promise<FactInput[]> {
  const term = `"${searchName(companyName).replace(/"/g, "")}"[Affiliation]`;
  const search = await eutils<{ esearchresult?: { idlist?: string[]; count?: string } }>("esearch.fcgi", {
    db: "pubmed",
    retmode: "json",
    retmax: String(max),
    sort: "pub_date",
    term,
  });
  const ids = search?.esearchresult?.idlist ?? [];
  if (!ids.length) return [];
  const summary = await eutils<{ result?: Record<string, PubmedSummary | string[]> }>("esummary.fcgi", { db: "pubmed", retmode: "json", id: ids.join(",") });
  const result = summary?.result ?? {};
  const facts = publicationFacts(ids.map((id) => result[id]).filter((s): s is PubmedSummary => !!s && !Array.isArray(s)));
  const total = Number(search?.esearchresult?.count ?? 0);
  if (facts.length && total > facts.length) {
    facts[0].data = { ...facts[0].data, total_publications: total };
  }
  return facts;
}
