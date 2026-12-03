"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runMatchForClient } from "@/lib/matching/service";

// runMatchForClient checks the admin password itself (requireAdminDb), like the other admin actions.

const uuid = z.uuid();
const extraContext = z.string().trim().max(2000, "Keep the note under 2,000 characters.");

export type RunMatchingState =
  | { status: "idle" }
  | { status: "done"; matches: number; recommended: number }
  | { status: "error"; message: string; details?: string[] };

/** The "Run matching" button: score one client against the pre-filtered partners and save the run. */
export async function runMatchingAction(_prev: RunMatchingState, formData: FormData): Promise<RunMatchingState> {
  const id = uuid.safeParse(formData.get("client_id"));
  if (!id.success) return { status: "error", message: "Unknown client." };
  const note = extraContext.safeParse(String(formData.get("extra_context") ?? ""));
  if (!note.success) return { status: "error", message: note.error.issues[0]?.message ?? "Check the note." };

  try {
    const result = await runMatchForClient(id.data, note.data || null);
    if (!result.ok) return { status: "error", message: result.message, details: result.reason === "no_candidates" ? result.details : undefined };
    revalidatePath(`/admin/clients/${id.data}`);
    revalidatePath("/admin");
    return { status: "done", matches: result.matches, recommended: result.recommended.length };
  } catch (error) {
    console.error("[admin] run matching failed", error);
    return { status: "error", message: "Matching failed before anything was saved. Please try again." };
  }
}
