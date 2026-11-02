import "server-only";
import { findDuplicates, type IntakeIdentity } from "@/lib/intake/duplicates";
import { requireAdminDb } from "./db";
import { expertiseFromDb, type ClientRow, type IntroductionRow, type MatchRow, type PartnerRow } from "./schema";

export type MatchWithPartner = MatchRow & {
  partner: Pick<PartnerRow, "id" | "company_name" | "expertise" | "availability" | "geographic_focus" | "capabilities" | "status"> | null;
};
export type MatchWithClient = MatchRow & { client: Pick<ClientRow, "id" | "company_name"> | null };
export type IntroWithMatch = IntroductionRow & {
  match:
    | (MatchRow & {
        client: Pick<ClientRow, "id" | "company_name" | "contact_name" | "email"> | null;
        partner: Pick<PartnerRow, "id" | "company_name" | "contact_name" | "email"> | null;
      })
    | null;
};

/** Normalize a partners row read from the database (expertise is stored as text). */
function partnerFromDb<T extends { expertise?: unknown } | null>(row: T): T {
  return row ? { ...row, expertise: expertiseFromDb(row.expertise as string | null) } : row;
}

function unwrap<T>(res: { data: unknown; error: unknown }): T {
  if (res.error) throw res.error;
  return res.data as T;
}

export async function listClients() {
  const db = await requireAdminDb();
  return unwrap<ClientRow[]>(await db.from("clients").select("*").order("created_at", { ascending: false }));
}

/** Possible duplicates among all clients or all partners, keyed by row id. */
export async function getDuplicates(table: "clients" | "partners") {
  const db = await requireAdminDb();
  return findDuplicates(unwrap<IntakeIdentity[]>(await db.from(table).select("id, company_name, email, created_at")));
}

export async function getClient(id: string) {
  const db = await requireAdminDb();
  const [client, matches, intros, duplicates] = await Promise.all([
    db.from("clients").select("*").eq("id", id).maybeSingle(),
    db
      .from("matches")
      .select("*, partner:partners(id, company_name, expertise, availability, geographic_focus, capabilities, status)")
      .eq("client_id", id)
      .order("fit_score", { ascending: false, nullsFirst: false }),
    db.from("introductions").select("id, match_id, matches!inner(client_id)").eq("matches.client_id", id),
    getDuplicates("clients"),
  ]);
  return {
    duplicates: duplicates.get(id) ?? [],
    client: unwrap<ClientRow | null>(client),
    matches: unwrap<MatchWithPartner[]>(matches).map((m) => ({ ...m, partner: partnerFromDb(m.partner) })),
    introducedMatchIds: new Set(unwrap<{ match_id: string }[]>(intros).map((i) => i.match_id)),
  };
}

export async function listPartners() {
  const db = await requireAdminDb();
  return unwrap<PartnerRow[]>(await db.from("partners").select("*").order("created_at", { ascending: false })).map(partnerFromDb);
}

export async function getPartner(id: string) {
  const db = await requireAdminDb();
  const [partner, matches, duplicates] = await Promise.all([
    db.from("partners").select("*").eq("id", id).maybeSingle(),
    db
      .from("matches")
      .select("*, client:clients(id, company_name)")
      .eq("partner_id", id)
      .order("created_at", { ascending: false }),
    getDuplicates("partners"),
  ]);
  return {
    partner: partnerFromDb(unwrap<PartnerRow | null>(partner)),
    matches: unwrap<MatchWithClient[]>(matches),
    duplicates: duplicates.get(id) ?? [],
  };
}

export async function listIntroductions() {
  const db = await requireAdminDb();
  return unwrap<IntroWithMatch[]>(
    await db
      .from("introductions")
      .select(
        "*, match:matches(*, client:clients(id, company_name, contact_name, email), partner:partners(id, company_name, contact_name, email))",
      )
      .order("created_at", { ascending: false }),
  );
}
