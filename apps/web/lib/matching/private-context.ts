// Private dossier facts (kind = 'private') for the exact client and partners being scored.
//
// Private facts are Gen2X's own notes (and later Folk and Slack imports). They are confidential,
// so this module:
//   - reads only the rows of the companies in one scoring run, never "all notes";
//   - only ever returns kind = 'private' rows, filtering again in code as a second check;
//   - keeps each row's id so evidence can be linked back to it;
//   - takes the database client as an argument. The caller must get it from
//     requireAdminDb() (lib/admin/db.ts), so this only runs inside an authorized server request.
//     Nothing calls it yet; it is wired into scoring in a follow-up.
// The text is untrusted data. fit-score.ts escapes it and the prompt tells Claude to treat it as data.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { DossierFactRow } from "./prompts/fit-score.ts";

export type CompanyType = "client" | "partner";

export type PrivateFactRow = DossierFactRow & { company_type: CompanyType; company_id: string };

/** Most private facts sent to Claude per company (newest kept). Bounds prompt size. */
export const MAX_PRIVATE_FACTS_PER_COMPANY = 30;

// The fewest columns that scoring needs. No `data` blob, no timestamps beyond ordering.
const COLUMNS = "id, company_type, company_id, kind, category, fact, source_url, source_date, created_at";

export type PrivateFactsDb = SupabaseClient;

function missingTable(error: { code?: string } | null) {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

type RawRow = PrivateFactRow & { created_at?: string };

async function fetchPrivate(db: PrivateFactsDb, type: CompanyType, ids: readonly string[]): Promise<RawRow[]> {
  if (!ids.length) return [];
  const base = db.from("dossier_facts").select(COLUMNS).eq("company_type", type);
  const scoped = ids.length === 1 ? base.eq("company_id", ids[0]) : base.in("company_id", [...ids]);
  const { data, error } = await scoped.eq("kind", "private").order("created_at", { ascending: true });
  // Before the dossier_facts migration runs there is simply no private context.
  if (missingTable(error)) return [];
  if (error) throw new Error(`Couldn't read private context (${error.code ?? "unknown"})`);
  return (data ?? []) as RawRow[];
}

function group(rows: RawRow[], type: CompanyType, ids: readonly string[]): Map<string, PrivateFactRow[]> {
  const wanted = new Set(ids);
  const byCompany = new Map<string, PrivateFactRow[]>(ids.map((id) => [id, []]));
  for (const row of rows) {
    // Second check, in case a query ever returns more than asked for.
    if (row.kind !== "private" || row.company_type !== type || !wanted.has(row.company_id)) continue;
    if (!row.fact?.trim()) continue;
    byCompany.get(row.company_id)!.push({
      id: row.id,
      company_type: row.company_type,
      company_id: row.company_id,
      kind: "private",
      category: row.category,
      fact: row.fact,
      source_url: row.source_url ?? null,
      source_date: row.source_date ?? null,
    });
  }
  for (const [id, list] of byCompany) byCompany.set(id, list.slice(-MAX_PRIVATE_FACTS_PER_COMPANY));
  return byCompany;
}

export type PrivateContext = {
  client: PrivateFactRow[];
  /** One entry per requested partner id; an empty list when the partner has no private facts. */
  partners: Map<string, PrivateFactRow[]>;
};

/** Private facts for one client and the partners being scored against it. Missing context is an empty list. */
export async function getPrivateContext(
  db: PrivateFactsDb,
  target: { clientId: string; partnerIds: readonly string[] },
): Promise<PrivateContext> {
  const partnerIds = [...new Set(target.partnerIds)];
  const [clientRows, partnerRows] = await Promise.all([
    fetchPrivate(db, "client", [target.clientId]),
    fetchPrivate(db, "partner", partnerIds),
  ]);
  return {
    client: group(clientRows, "client", [target.clientId]).get(target.clientId) ?? [],
    partners: group(partnerRows, "partner", partnerIds),
  };
}
