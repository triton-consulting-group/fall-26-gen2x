"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminDb } from "@/lib/admin/db";
import { normalizeDomain, sourceKey } from "@/lib/dossier/sources";

// Edit the list of public sources dossiers are built from. Each action checks the admin password
// itself (requireAdminDb). Changes apply on the next refresh; turning a source off hides its facts
// from dossiers and the pre-filter straight away.

export type SourceFormState = { status: "idle" } | { status: "saved"; message: string } | { status: "error"; message: string };

const key = z.string().regex(/^[a-z0-9_]{2,40}$/);
const name = z.string().trim().min(1, "Give the source a name.").max(80, "Keep the name under 80 characters.");
const focus = z
  .string()
  .trim()
  .max(300, "Keep the description under 300 characters.")
  .transform((v) => v || null);
const appliesTo = z.enum(["client", "partner", "both"]);

const MISSING_TABLE = "The sources table isn't set up yet. Run the dossier_sources migration first.";

function tableMissing(error: { code?: string } | null) {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

function revalidate() {
  revalidatePath("/admin/settings");
  revalidatePath("/admin", "layout");
}

/** Add a site for Claude to search when building dossiers. */
export async function addSourceAction(_prev: SourceFormState, formData: FormData): Promise<SourceFormState> {
  const parsed = z
    .object({ name, focus, applies_to: appliesTo })
    .safeParse({ name: formData.get("name") ?? "", focus: formData.get("focus") ?? "", applies_to: formData.get("applies_to") });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0].message };
  const domain = normalizeDomain(String(formData.get("domain") ?? ""));
  if (!domain) return { status: "error", message: "That doesn't look like a website. Try something like endpts.com." };

  const db = await requireAdminDb();
  const { data: existing, error: readError } = await db.from("dossier_sources").select("key, domain");
  if (tableMissing(readError)) return { status: "error", message: MISSING_TABLE };
  if (readError) throw readError;
  if (existing.some((s) => s.domain === domain)) return { status: "error", message: `${domain} is already a source.` };

  const { error } = await db.from("dossier_sources").insert({
    key: sourceKey(parsed.data.name, existing.map((s) => s.key)),
    name: parsed.data.name,
    kind: "site_search",
    domain,
    focus: parsed.data.focus,
    applies_to: parsed.data.applies_to,
    enabled: true,
    sort_order: 100 + existing.length * 10,
  });
  if (error) throw error;
  revalidate();
  return { status: "saved", message: `Added ${parsed.data.name}. It's used from each company's next refresh.` };
}

/** Rename a source, change who it applies to, turn it on or off, or (for added sites) change the site. */
export async function updateSourceAction(_prev: SourceFormState, formData: FormData): Promise<SourceFormState> {
  const parsed = z
    .object({ key, name, focus, applies_to: appliesTo })
    .safeParse({ key: formData.get("key"), name: formData.get("name") ?? "", focus: formData.get("focus") ?? "", applies_to: formData.get("applies_to") });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0].message };

  const db = await requireAdminDb();
  const { data: current, error: readError } = await db.from("dossier_sources").select("kind").eq("key", parsed.data.key).maybeSingle();
  if (tableMissing(readError)) return { status: "error", message: MISSING_TABLE };
  if (readError) throw readError;
  if (!current) return { status: "error", message: "That source no longer exists." };

  const changes: Record<string, unknown> = {
    name: parsed.data.name,
    applies_to: parsed.data.applies_to,
    enabled: formData.get("enabled") === "on",
    updated_at: new Date().toISOString(),
  };
  if (current.kind === "site_search") {
    const domain = normalizeDomain(String(formData.get("domain") ?? ""));
    if (!domain) return { status: "error", message: "That doesn't look like a website. Try something like endpts.com." };
    changes.domain = domain;
    changes.focus = parsed.data.focus;
  }
  const { error } = await db.from("dossier_sources").update(changes).eq("key", parsed.data.key);
  if (error) throw error;
  revalidate();
  return { status: "saved", message: "Saved." };
}

/**
 * Remove an added site. Its facts drop out of dossiers and matching at once and are cleared on each
 * company's next refresh (except ones an admin edited). Built-in sources can only be turned off.
 */
export async function removeSourceAction(formData: FormData) {
  const sourceKey = key.parse(formData.get("key"));
  const db = await requireAdminDb();
  const { error } = await db.from("dossier_sources").delete().eq("key", sourceKey).eq("kind", "site_search");
  if (error) throw error;
  revalidate();
}
