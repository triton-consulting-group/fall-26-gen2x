// The public sources dossiers are built from. An admin edits the list on the Settings page:
// built-in lookups can be turned on or off, and any site can be added for Claude to search
// (news, newsletters, grant listings). Only enabled sources are looked up, shown or used for
// matching, so turning one off takes its facts out of the pre-filter straight away.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompanyType } from "./types.ts";

export type SourceKind = "website" | "pubmed" | "clinicaltrials" | "openfda" | "site_search";
export type AppliesTo = CompanyType | "both";

export type SourceConfig = {
  key: string;
  name: string;
  kind: SourceKind;
  /** Site to search, for site_search sources. */
  domain: string | null;
  /** What to look for on that site. */
  focus: string | null;
  applies_to: AppliesTo;
  enabled: boolean;
  sort_order: number;
};

export const BUILT_IN_KINDS: readonly SourceKind[] = ["website", "pubmed", "clinicaltrials", "openfda"];

/** Matches the seed rows in the dossier_sources migration. Used until that migration runs. */
export const DEFAULT_SOURCES: readonly SourceConfig[] = [
  { key: "website", name: "Company website", kind: "website", domain: null, focus: null, applies_to: "both", enabled: true, sort_order: 10 },
  { key: "pubmed", name: "PubMed", kind: "pubmed", domain: null, focus: null, applies_to: "both", enabled: true, sort_order: 20 },
  { key: "clinicaltrials", name: "ClinicalTrials.gov", kind: "clinicaltrials", domain: null, focus: null, applies_to: "client", enabled: false, sort_order: 30 },
  { key: "openfda", name: "FDA 510(k) database", kind: "openfda", domain: null, focus: null, applies_to: "client", enabled: false, sort_order: 40 },
  site("fierce_biotech", "Fierce Biotech", "fiercebiotech.com", "News about the company: funding, deals, pipeline and leadership.", "both", 50),
  site("biocom", "Biocom California", "biocom.org", "Newsletters, member news and events that mention the company.", "both", 60),
  site("sbir", "SBIR grant awards", "sbir.gov", "SBIR or STTR grants awarded to the company.", "client", 70),
  site("connect_sd", "CONNECT San Diego", "connect.org", "Investment news, awards and programs that mention the company.", "both", 80),
];

function site(key: string, name: string, domain: string, focus: string, applies_to: AppliesTo, sort_order: number): SourceConfig {
  return { key, name, kind: "site_search", domain, focus, applies_to, enabled: true, sort_order };
}

/** Every source, in display order. Before the migration runs, the defaults. */
export async function loadSources(db: SupabaseClient): Promise<SourceConfig[]> {
  const { data, error } = await db.from("dossier_sources").select("key, name, kind, domain, focus, applies_to, enabled, sort_order").order("sort_order").order("name");
  if (error?.code === "42P01" || error?.code === "PGRST205") return [...DEFAULT_SOURCES];
  if (error) throw error;
  return (data ?? []) as SourceConfig[];
}

/** Enabled sources that apply to this kind of company, in display order. */
export function activeSources(sources: readonly SourceConfig[], type: CompanyType) {
  return sources.filter((s) => s.enabled && (s.applies_to === "both" || s.applies_to === type)).sort((a, b) => a.sort_order - b.sort_order);
}

/**
 * Facts from sources that are turned off (or no longer apply to this kind of company) are left
 * out of the dossier and the pre-filter. Hand-added facts and private notes always count.
 */
export function activeFacts<F extends { source: string; kind?: string }>(facts: readonly F[], sources: readonly SourceConfig[], type: CompanyType): F[] {
  const keys = new Set(activeSources(sources, type).map((s) => s.key));
  return facts.filter((f) => f.source === "manual" || (f.kind !== undefined && f.kind !== "public") || keys.has(f.source));
}

/** Labels for each source key, for the dossier panel. */
export function sourceLabels(sources: readonly SourceConfig[]): Record<string, string> {
  return { ...Object.fromEntries(sources.map((s) => [s.key, s.name])), manual: "Added by an admin" };
}

/** A key for a new source, from its name: "Endpoints News" → "endpoints_news". Never clashes with an existing key. */
export function sourceKey(name: string, taken: Iterable<string>) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 32) || "source";
  const used = new Set([...taken, "manual", ...BUILT_IN_KINDS]);
  let key = base.length < 2 ? `${base}_source` : base;
  for (let n = 2; used.has(key); n++) key = `${base.slice(0, 36)}_${n}`;
  return key;
}

/** Clean up an admin-typed site: "https://www.FierceBiotech.com/news" → "fiercebiotech.com". Null if it isn't a site. */
export function normalizeDomain(value: string | null | undefined) {
  const raw = value?.trim().toLowerCase();
  if (!raw) return null;
  try {
    const host = new URL(/^https?:\/\//.test(raw) ? raw : `https://${raw}`).hostname.replace(/^www\./, "");
    return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(host) && !host.startsWith(".") && !host.includes("..") ? host : null;
  } catch {
    return null;
  }
}
