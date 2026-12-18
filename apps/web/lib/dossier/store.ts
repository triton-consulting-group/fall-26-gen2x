import "server-only";
import { requireAdminDb } from "@/lib/admin/db";
import { refreshCompany, type RefreshOutcome } from "./persist";
import type { CompanyType, DossierFact } from "./types";

export type { RefreshOutcome };

type Db = Awaited<ReturnType<typeof requireAdminDb>>;

/** Before the dossier_facts migration runs, pages should still load, just without dossiers. */
function missingTable(error: { code?: string } | null) {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

export async function getDossier(type: CompanyType, id: string) {
  const db = await requireAdminDb();
  const { data, error } = await db
    .from("dossier_facts")
    .select("*")
    .eq("company_type", type)
    .eq("company_id", id)
    .order("source")
    .order("source_date", { ascending: false, nullsFirst: false })
    .order("created_at");
  if (missingTable(error)) return [];
  if (error) throw error;
  return (data ?? []) as DossierFact[];
}

/**
 * Dossier facts for many companies at once, keyed by company id (for the pre-filter).
 * Pass `kind` to read only public or only private facts; without it every row is returned.
 */
export async function getDossiers(type: CompanyType, ids?: readonly string[], kind?: "public" | "private") {
  return readDossiers(await requireAdminDb(), type, ids, kind);
}

/**
 * getDossiers without the password check, for a caller that already holds the service-role
 * client and has its own reason to be trusted (the automatic match run after public intake).
 */
export async function readDossiers(db: Db, type: CompanyType, ids?: readonly string[], kind?: "public" | "private") {
  let query = db.from("dossier_facts").select("*").eq("company_type", type);
  if (ids) query = query.in("company_id", ids);
  if (kind) query = query.eq("kind", kind);
  const { data, error } = await query;
  if (missingTable(error)) return new Map<string, DossierFact[]>();
  if (error) throw error;
  const byCompany = new Map<string, DossierFact[]>();
  for (const fact of (data ?? []) as DossierFact[]) {
    byCompany.set(fact.company_id, [...(byCompany.get(fact.company_id) ?? []), fact]);
  }
  return byCompany;
}

/** Refresh one company's public dossier. Checks the admin password first. */
export async function refreshDossier(type: CompanyType, id: string, websiteOverride?: string | null): Promise<RefreshOutcome> {
  return refreshCompany(await requireAdminDb(), type, id, websiteOverride);
}
