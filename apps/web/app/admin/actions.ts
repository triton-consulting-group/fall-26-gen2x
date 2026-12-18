"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdminDb } from "@/lib/admin/db";
import {
  adminClientSchema,
  adminIntroSchema,
  adminPartnerSchema,
  matchStatusSchema,
  partnerStatusSchema,
  readForm,
  type AdminFieldErrors,
  type AdminFormState,
} from "@/lib/admin/forms";
import { GmailError } from "@/lib/email/gmail";
import { deliverIntro } from "@/lib/email/intro";
import { normalizeRecord } from "@/lib/intake/normalize";

// Every action checks the admin password itself (requireAdminDb), because Server Actions
// can be POSTed to directly, not only from the dashboard UI.

const uuid = z.uuid();

function invalid(error: z.ZodError): AdminFormState {
  return {
    status: "error",
    message: "Please fix the highlighted fields.",
    fieldErrors: z.flattenError(error).fieldErrors as AdminFieldErrors,
  };
}

function failed(where: string, err: unknown): AdminFormState {
  console.error(`[admin] ${where} failed`, err);
  return { status: "error", message: "Couldn't save to the database. Please try again." };
}

export async function createClientAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const parsed = adminClientSchema.safeParse(readForm(formData));
  if (!parsed.success) return invalid(parsed.error);

  const db = await requireAdminDb();
  const { data, error } = await db.from("clients").insert(normalizeRecord(parsed.data)).select("id").single();
  if (error) return failed("create client", error);

  revalidatePath("/admin", "layout");
  redirect(`/admin/clients/${data.id}`);
}

export async function updateClientAction(id: string, _prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  if (!uuid.safeParse(id).success) return { status: "error", message: "Unknown client." };
  const parsed = adminClientSchema.safeParse(readForm(formData));
  if (!parsed.success) return invalid(parsed.error);

  const db = await requireAdminDb();
  const { error } = await db.from("clients").update(normalizeRecord(parsed.data)).eq("id", id);
  if (error) return failed("update client", error);

  revalidatePath("/admin", "layout");
  return { status: "saved", message: "Client saved." };
}

export async function updatePartnerAction(id: string, _prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  if (!uuid.safeParse(id).success) return { status: "error", message: "Unknown partner." };
  const parsed = adminPartnerSchema.safeParse(readForm(formData, ["expertise"]));
  if (!parsed.success) return invalid(parsed.error);

  const db = await requireAdminDb();
  const record = normalizeRecord(parsed.data);
  const { error } = await db.from("partners").update(record).eq("id", id);
  if (error && isMissingRatingColumn(error)) {
    // Database without the partner_rating migration yet: save everything else.
    const rest: Partial<typeof record> = { ...record };
    delete rest.rating;
    delete rest.rating_note;
    const retry = await db.from("partners").update(rest).eq("id", id);
    if (retry.error) return failed("update partner", retry.error);
    revalidatePath("/admin", "layout");
    return { status: "saved", message: "Partner saved. Ratings can't be stored until the partner_rating migration is applied." };
  }
  if (error) return failed("update partner", error);

  revalidatePath("/admin", "layout");
  return { status: "saved", message: "Partner saved." };
}

/** Quick approve / reject buttons on the partner review queue. */
export async function setPartnerStatusAction(formData: FormData) {
  const id = uuid.parse(formData.get("id"));
  const status = partnerStatusSchema.parse(formData.get("status"));
  const db = await requireAdminDb();
  const { error } = await db.from("partners").update({ status }).eq("id", id);
  if (error) throw error;
  revalidatePath("/admin", "layout");
}

/** Approve or reject a suggested client–partner match. */
export async function setMatchStatusAction(formData: FormData) {
  const id = uuid.parse(formData.get("id"));
  const status = matchStatusSchema.parse(formData.get("status"));
  const db = await requireAdminDb();
  const { error } = await db.from("matches").update({ status }).eq("id", id);
  if (error) throw error;
  revalidatePath("/admin", "layout");
}

/** Start an introduction for an approved match. Email drafting and sending come later (#73, #75). */
export async function createIntroductionAction(formData: FormData) {
  const matchId = uuid.parse(formData.get("match_id"));
  const db = await requireAdminDb();

  const { data: match, error: matchError } = await db.from("matches").select("status").eq("id", matchId).single();
  if (matchError) throw matchError;
  if (match.status !== "approved") throw new Error("Only approved matches can be introduced.");

  const { data: existing } = await db.from("introductions").select("id").eq("match_id", matchId).maybeSingle();
  if (!existing) {
    const { error } = await db.from("introductions").insert({ match_id: matchId, outcome: "in_progress" });
    if (error) throw error;
  }

  revalidatePath("/admin", "layout");
  redirect("/admin/intros");
}

export async function updateIntroductionAction(id: string, _prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  if (!uuid.safeParse(id).success) return { status: "error", message: "Unknown introduction." };
  const parsed = adminIntroSchema.safeParse(readForm(formData));
  if (!parsed.success) return invalid(parsed.error);

  const intent = formData.get("intent");
  const markSent = intent === "mark_sent";
  // Draft in, or send from, the connected Gen2X Gmail inbox (lib/email/intro.ts).
  const viaGmail = intent === "gmail_draft" || intent === "gmail_send";
  const draft = parsed.data.email_draft;
  if (markSent && !draft) {
    return { status: "error", message: "Write the intro email before marking it sent." };
  }
  if (viaGmail && !draft) {
    return { status: "error", message: "Write the intro email first." };
  }

  const update = {
    email_draft: draft,
    outcome: parsed.data.outcome,
    deal_value: parsed.data.deal_value,
    referral_fee: parsed.data.referral_fee,
    // Gmail sends set the date themselves once the email has actually gone out.
    ...(viaGmail ? {} : { sent_at: markSent ? (parsed.data.sent_at ?? new Date().toISOString()) : parsed.data.sent_at }),
    ...(markSent ? { final_email: draft } : {}),
  };

  const db = await requireAdminDb();
  const { error } = await db.from("introductions").update(update).eq("id", id);
  if (error) return failed("update introduction", error);

  if (viaGmail) {
    try {
      const result = await deliverIntro(db, id, draft!, intent === "gmail_send");
      revalidatePath("/admin", "layout");
      return result.ok ? { status: "saved", message: result.message } : { status: "error", message: result.message };
    } catch (err) {
      console.error("[admin] gmail intro failed", err instanceof GmailError ? `${err.status} ${err.message}` : err);
      return { status: "error", message: err instanceof GmailError ? `Gmail didn't accept it: ${err.message}` : "Couldn't reach Gmail. Please try again." };
    }
  }

  revalidatePath("/admin", "layout");
  return {
    status: "saved",
    message: markSent ? "Recorded as sent. Use this when the email went out some other way." : "Introduction saved.",
  };
}

/** Postgres "undefined column" / PostgREST "column not in schema cache" for the rating columns. */
function isMissingRatingColumn(error: { code?: string; message?: string }) {
  return (error.code === "42703" || error.code === "PGRST204") && /rating/.test(error.message ?? "");
}
