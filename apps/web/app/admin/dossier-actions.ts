"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminDb } from "@/lib/admin/db";
import { refreshDossier, type RefreshOutcome } from "@/lib/dossier/store";
import { normalizeWebsite } from "@/lib/dossier/website";

// Like the other admin actions, each one checks the admin password itself (requireAdminDb).

const uuid = z.uuid();
const companyType = z.enum(["client", "partner"]);

export type RefreshState =
  | { status: "idle" }
  | { status: "done"; outcome: RefreshOutcome }
  | { status: "error"; message: string };

/** Save the website (if changed) and re-run every public lookup for one company. */
export async function refreshDossierAction(_prev: RefreshState, formData: FormData): Promise<RefreshState> {
  const type = companyType.safeParse(formData.get("company_type"));
  const id = uuid.safeParse(formData.get("company_id"));
  if (!type.success || !id.success) return { status: "error", message: "Unknown company." };

  const typed = String(formData.get("website") ?? "").trim();
  const website = typed ? normalizeWebsite(typed) : null;
  if (typed && !website) return { status: "error", message: "That doesn't look like a website. Try something like example.com." };

  try {
    // An empty box means "work it out from the email"; anything typed is saved as is.
    const outcome = await refreshDossier(type.data, id.data, typed ? website : undefined);
    revalidatePath(`/admin/${type.data}s/${id.data}`);
    return { status: "done", outcome };
  } catch (error) {
    console.error("[admin] dossier refresh failed", error);
    return { status: "error", message: "Couldn't refresh the dossier. Please try again." };
  }
}

const factText = z.string().trim().min(1, "Write the fact.").max(2000);
const sourceUrl = z
  .string()
  .trim()
  .max(1000)
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^https?:\/\//i.test(v), "Links must start with http:// or https://");

/** Edit a fact's wording. Edited facts are kept when the dossier refreshes. */
export async function updateDossierFactAction(formData: FormData) {
  const id = uuid.parse(formData.get("id"));
  const fact = factText.parse(formData.get("fact"));
  const db = await requireAdminDb();
  const { data, error } = await db.from("dossier_facts").update({ fact, edited: true }).eq("id", id).select("company_type, company_id").single();
  if (error) throw error;
  revalidatePath(`/admin/${data.company_type}s/${data.company_id}`);
}

/** Hide a fact (the ×): it leaves the dossier and the pre-filter, and refreshes don't bring it back. */
export async function hideDossierFactAction(formData: FormData) {
  await setHidden(formData, true);
}

export async function restoreDossierFactAction(formData: FormData) {
  await setHidden(formData, false);
}

async function setHidden(formData: FormData, hidden: boolean) {
  const id = uuid.parse(formData.get("id"));
  const db = await requireAdminDb();
  const { data, error } = await db.from("dossier_facts").update({ hidden }).eq("id", id).select("company_type, company_id").single();
  if (error) throw error;
  revalidatePath(`/admin/${data.company_type}s/${data.company_id}`);
}

/** Delete a fact for good. Used for facts added by hand; fetched facts are hidden instead, or a refresh would bring them back. */
export async function deleteDossierFactAction(formData: FormData) {
  const id = uuid.parse(formData.get("id"));
  const db = await requireAdminDb();
  const { data, error } = await db.from("dossier_facts").delete().eq("id", id).select("company_type, company_id").single();
  if (error) throw error;
  revalidatePath(`/admin/${data.company_type}s/${data.company_id}`);
}

/** An admin adds a public fact by hand, such as a certification a site blocks us from reading. */
export async function addDossierFactAction(formData: FormData) {
  const type = companyType.parse(formData.get("company_type"));
  const companyId = uuid.parse(formData.get("company_id"));
  const fact = factText.parse(formData.get("fact"));
  const url = sourceUrl.parse(formData.get("source_url") ?? undefined);
  const db = await requireAdminDb();
  const { error } = await db.from("dossier_facts").insert({
    company_type: type,
    company_id: companyId,
    kind: "public",
    source: "manual",
    category: "note",
    fact,
    source_url: url,
    edited: true,
  });
  if (error) throw error;
  revalidatePath(`/admin/${type}s/${companyId}`);
}
