"use server";

import Anthropic from "@anthropic-ai/sdk";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminDb } from "@/lib/admin/db";
import { expertiseFromDb, labelFor } from "@/lib/admin/schema";
import { draftIntroEmail, introModel, type IntroDraftClient } from "@/lib/email/intro-draft";
import { INDUSTRY_OPTIONS, TIMELINE_OPTIONS } from "@/lib/forms/client-intake";
import { EXPERTISE_OPTIONS, GEOGRAPHIC_FOCUS_OPTIONS } from "@/lib/forms/partner-application";
import { categorizeClient } from "@/lib/intake/categorize";

// Checks the admin password itself (requireAdminDb), because Server Actions can be POSTed to directly.

const uuid = z.uuid();
const note = z.string().trim().max(1000, "Keep the note under 1,000 characters.");

export type DraftIntroState = { status: "idle" } | { status: "done"; model: string } | { status: "error"; message: string };

/** Fields shown as "—" by labelFor become null, so the prompt says "(not provided)". */
const label = (text: string) => (text === "—" ? null : text);

/** "Draft with Claude" on an intro: write a first draft into the intro's email box. Nothing is sent. */
export async function draftIntroAction(_prev: DraftIntroState, formData: FormData): Promise<DraftIntroState> {
  const id = uuid.safeParse(formData.get("intro_id"));
  if (!id.success) return { status: "error", message: "Unknown introduction." };
  const steer = note.safeParse(String(formData.get("note") ?? ""));
  if (!steer.success) return { status: "error", message: steer.error.issues[0]?.message ?? "Check the note." };

  const db = await requireAdminDb();
  if (!process.env.ANTHROPIC_API_KEY) {
    return { status: "error", message: "Drafting isn't set up yet: ANTHROPIC_API_KEY is missing on the server." };
  }

  // Only the columns the email may use. Budget, scores, rationale and private notes are not read.
  const { data: intro, error } = await db
    .from("introductions")
    .select(
      "id, sent_at, match:matches(status, client:clients(company_name, contact_name, industry, project_scope, technical_requirements, timeline), partner:partners(company_name, contact_name, capabilities, expertise, geographic_focus))",
    )
    .eq("id", id.data)
    .maybeSingle();
  if (error) {
    console.error("[admin] load intro for drafting failed", error);
    return { status: "error", message: "Couldn't load this intro. Please try again." };
  }
  type Row = {
    sent_at: string | null;
    match: {
      status: string;
      client: { company_name: string; contact_name: string | null; industry: string | null; project_scope: string | null; technical_requirements: string | null; timeline: string | null } | null;
      partner: { company_name: string; contact_name: string | null; capabilities: string | null; expertise: string | null; geographic_focus: string | null } | null;
    } | null;
  };
  const row = intro as Row | null;
  const client = row?.match?.client;
  const partner = row?.match?.partner;
  if (!row || !client || !partner) return { status: "error", message: "This intro is missing its client or partner." };
  if (row.sent_at) return { status: "error", message: "This intro was already sent." };

  const partnerAreas = expertiseFromDb(partner.expertise);
  const shared = categorizeClient(client).needs.filter((need) => partnerAreas.includes(need));

  try {
    const result = await draftIntroEmail(new Anthropic() as unknown as IntroDraftClient, introModel(), {
      client: {
        company_name: client.company_name,
        contact_name: client.contact_name,
        industry: label(labelFor(INDUSTRY_OPTIONS, client.industry)),
        project_scope: client.project_scope,
        technical_requirements: client.technical_requirements,
        timeline: label(labelFor(TIMELINE_OPTIONS, client.timeline)),
      },
      partner: {
        company_name: partner.company_name,
        contact_name: partner.contact_name,
        capabilities: partner.capabilities,
        expertise: partnerAreas.map((a) => labelFor(EXPERTISE_OPTIONS, a)),
        region: label(labelFor(GEOGRAPHIC_FOCUS_OPTIONS, partner.geographic_focus)),
      },
      sharedAreas: shared.map((a) => labelFor(EXPERTISE_OPTIONS, a)),
      note: steer.data || null,
      signature: process.env.INTRO_SIGNATURE?.trim().replace(/\\n/g, "\n") || "Best,\nThe Gen2X team",
    });
    if (!result.ok) return { status: "error", message: result.message };

    const { error: saveError } = await db.from("introductions").update({ email_draft: result.draft }).eq("id", id.data).is("sent_at", null);
    if (saveError) {
      console.error("[admin] save intro draft failed", saveError);
      return { status: "error", message: "Claude wrote a draft but it couldn't be saved. Please try again." };
    }
    revalidatePath("/admin/intros");
    return { status: "done", model: result.model };
  } catch (err) {
    console.error("[admin] draft intro failed", err);
    return { status: "error", message: "Drafting failed. Nothing was changed. Please try again." };
  }
}
