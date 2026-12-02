// Store a refresh in dossier_facts. Shared by the dashboard (via store.ts, after the admin
// check) and the bulk refresh script, so both write facts the same way.

import type { SupabaseClient } from "@supabase/supabase-js";
import { planRefresh, runLookups, type StoredFact } from "./refresh.ts";
import { activeSources, loadSources, sourceLabels } from "./sources.ts";
import type { CompanyType } from "./types.ts";
import { websiteFromEmail } from "./website.ts";

export const COMPANY_TABLE = { client: "clients", partner: "partners" } as const;

export type RefreshOutcome = { website: string | null; results: { source: string; label: string; ok: boolean; count: number; error?: string }[] };

/**
 * Look a company up in every enabled public source and store what came back. With no website saved,
 * it is guessed from the contact's work email and saved. `websiteOverride` sets it instead.
 */
export async function refreshCompany(db: SupabaseClient, type: CompanyType, id: string, websiteOverride?: string | null): Promise<RefreshOutcome> {
  const { data: company, error } = await db.from(COMPANY_TABLE[type]).select("id, company_name, email, website").eq("id", id).single();
  if (error) throw error;

  const website: string | null = websiteOverride !== undefined ? websiteOverride : (company.website ?? websiteFromEmail(company.email));
  if (website !== company.website) {
    const { error: saveError } = await db.from(COMPANY_TABLE[type]).update({ website }).eq("id", id);
    if (saveError) throw saveError;
  }

  const { data, error: readError } = await db
    .from("dossier_facts")
    .select("id, source, category, fact, source_url, kind, edited, hidden")
    .eq("company_type", type)
    .eq("company_id", id);
  if (readError) throw readError;
  const existing = (data ?? []) as StoredFact[];
  const avoid = existing.filter((f) => f.hidden && f.source === "website").map((f) => f.fact);

  const sources = await loadSources(db);
  const results = await runLookups({ id, company_name: company.company_name, website }, type, avoid, sources);
  const { remove, insert } = planRefresh(existing, results, new Set(activeSources(sources, type).map((s) => s.key)));
  const labels = sourceLabels(sources);

  if (remove.length) {
    const { error: deleteError } = await db.from("dossier_facts").delete().in("id", remove);
    if (deleteError) throw deleteError;
  }
  if (insert.length) {
    const now = new Date().toISOString();
    const { error: insertError } = await db.from("dossier_facts").insert(
      insert.map((f) => ({
        company_type: type,
        company_id: id,
        kind: "public",
        source: f.source,
        category: f.category,
        fact: f.fact,
        source_url: f.source_url,
        source_date: f.source_date ?? null,
        data: f.data ?? {},
        fetched_at: now,
      })),
    );
    if (insertError) throw insertError;
  }

  return {
    website,
    results: results.map((r) => {
      const label = labels[r.source] ?? r.source;
      return r.ok ? { source: r.source, label, ok: true, count: r.facts.length } : { source: r.source, label, ok: false, count: 0, error: r.error };
    }),
  };
}
