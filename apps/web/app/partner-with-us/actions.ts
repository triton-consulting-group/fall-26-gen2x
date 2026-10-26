"use server";

import { z } from "zod";
import { MULTI_VALUE_FIELDS, partnerApplicationSchema, type PartnerFieldErrors } from "@/lib/forms/partner-application";
import { expertiseToDb } from "@/lib/admin/schema";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type FormValues = Record<string, string | string[]>;

export type SubmitState =
  | { status: "idle" }
  | { status: "success" }
  | { status: "error"; message: string; fieldErrors?: PartnerFieldErrors; values?: FormValues };

/** Hidden field real people never see. Bots that fill every input get a fake success. */
const HONEYPOT = "website";

const isMulti = (key: string) => (MULTI_VALUE_FIELDS as readonly string[]).includes(key);

export async function submitPartnerApplication(_prev: SubmitState, formData: FormData): Promise<SubmitState> {
  const raw: FormValues = {};
  for (const key of new Set(formData.keys())) {
    if (key.startsWith("$ACTION")) continue;
    const all = formData.getAll(key).filter((v): v is string => typeof v === "string");
    raw[key] = isMulti(key) ? all : all[0] ?? "";
  }
  // Unchecked checkbox groups don't appear in FormData at all.
  for (const key of MULTI_VALUE_FIELDS) raw[key] ??= [];

  if (raw[HONEYPOT]) return { status: "success" };
  delete raw[HONEYPOT];

  const parsed = partnerApplicationSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors as PartnerFieldErrors,
      values: raw,
    };
  }

  try {
    const supabase = createSupabaseServerClient();
    // id, status and created_at are set by the database.
    const { previous_engagements, ...partner } = parsed.data;
    const capabilities = previous_engagements
      ? `${partner.capabilities}\n\nPrevious engagements:\n${previous_engagements}`
      : partner.capabilities;
    const { error } = await supabase
      .from("partners")
      .insert({ ...partner, capabilities, expertise: expertiseToDb(partner.expertise) });
    if (error) throw error;
  } catch (err) {
    console.error("[partner-application] insert failed", err);
    return {
      status: "error",
      message: "Something went wrong on our end and your application wasn't saved. Please try again in a moment.",
      values: raw,
    };
  }

  return { status: "success" };
}
