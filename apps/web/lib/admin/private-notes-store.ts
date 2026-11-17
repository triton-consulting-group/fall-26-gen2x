import "server-only";
import { requireAdminDb } from "./db";
import {
  companyTable,
  missingDossierTable,
  privateNoteWrite,
  type CompanyType,
  type PrivateNote,
} from "./private-notes";

export type NoteWriteResult = { ok: true } | { ok: false; message: string };

const NOTE_FILTER = { kind: "private", source: "note", category: "note" } as const;

function unavailable(error: { code?: string } | null): NoteWriteResult | null {
  if (!missingDossierTable(error)) return null;
  return { ok: false, message: "Private notes aren't available on this database yet." };
}

async function companyExists(type: CompanyType, id: string): Promise<NoteWriteResult | null> {
  const db = await requireAdminDb();
  const { data, error } = await db.from(companyTable(type)).select("id").eq("id", id).maybeSingle();
  if (error) {
    console.error("[admin] private note company lookup failed", error);
    return { ok: false, message: "Couldn't read that company. Please try again." };
  }
  if (!data) return { ok: false, message: "That company is not on this dashboard." };
  return null;
}

export async function listPrivateNotes(type: CompanyType, id: string): Promise<PrivateNote[]> {
  const db = await requireAdminDb();
  const { data, error } = await db
    .from("dossier_facts")
    .select("id, company_type, company_id, fact, created_at")
    .eq("company_type", type)
    .eq("company_id", id)
    .match(NOTE_FILTER)
    .order("created_at", { ascending: false });
  if (missingDossierTable(error)) return [];
  if (error) throw error;
  return (data ?? []) as PrivateNote[];
}

export async function addPrivateNote(type: CompanyType, id: string, fact: string): Promise<NoteWriteResult> {
  const missing = await companyExists(type, id);
  if (missing) return missing;

  const db = await requireAdminDb();
  const { error } = await db.from("dossier_facts").insert({
    company_type: type,
    company_id: id,
    ...privateNoteWrite(fact),
  });
  const blocked = unavailable(error);
  if (blocked) return blocked;
  if (error) {
    console.error("[admin] add private note failed", error);
    return { ok: false, message: "Couldn't save the note. Please try again." };
  }
  return { ok: true };
}

export async function updatePrivateNote(type: CompanyType, companyId: string, noteId: string, fact: string): Promise<NoteWriteResult> {
  const db = await requireAdminDb();
  const { data, error } = await db
    .from("dossier_facts")
    .update({ fact, edited: true })
    .eq("id", noteId)
    .eq("company_type", type)
    .eq("company_id", companyId)
    .match(NOTE_FILTER)
    .select("id");
  const blocked = unavailable(error);
  if (blocked) return blocked;
  if (error) {
    console.error("[admin] update private note failed", error);
    return { ok: false, message: "Couldn't save the note. Please try again." };
  }
  if (!data?.length) return { ok: false, message: "That note is not on this company." };
  return { ok: true };
}

export async function deletePrivateNote(type: CompanyType, companyId: string, noteId: string): Promise<NoteWriteResult> {
  const db = await requireAdminDb();
  const { data, error } = await db
    .from("dossier_facts")
    .delete()
    .eq("id", noteId)
    .eq("company_type", type)
    .eq("company_id", companyId)
    .match(NOTE_FILTER)
    .select("id");
  const blocked = unavailable(error);
  if (blocked) return blocked;
  if (error) {
    console.error("[admin] delete private note failed", error);
    return { ok: false, message: "Couldn't remove the note. Please try again." };
  }
  if (!data?.length) return { ok: false, message: "That note is not on this company." };
  return { ok: true };
}
