"use server";

import { z } from "zod";
import {
  MULTI_VALUE_FIELDS,
  partnerApplicationSchema,
  partnerDetailsSchema,
  type PartnerFieldErrors,
} from "@/lib/forms/partner-application";
import { normalizeRecord } from "@/lib/intake/normalize";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type FormValues = Record<string, string | string[]>;

export type SubmitState =
  | { status: "idle" }
  | { status: "success" }
  | { status: "error"; message: string; fieldErrors?: PartnerFieldErrors; values?: FormValues };

/** Hidden field real people never see. Bots that fill every input get a fake success. */
const HONEYPOT = "website";

/** Follow-up links carry this hidden field. It picks the existing partner to update. */
const TOKEN = "detail_token";

const isMulti = (key: string) => (MULTI_VALUE_FIELDS as readonly string[]).includes(key);

/** With a follow-up link, completes the existing partner. Without one, creates a new partner. */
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

  const token = typeof raw[TOKEN] === "string" ? raw[TOKEN] : undefined;
  delete raw[TOKEN];
  const linked = token !== undefined;

  const parsed = (linked ? partnerDetailsSchema : partnerApplicationSchema).safeParse(raw);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors as PartnerFieldErrors,
      values: raw,
    };
  }

  if (linked && !z.uuid().safeParse(token).success) {
    return { status: "error", message: "This link has expired or isn't valid. Please contact Gen2X for a new one." };
  }

  try {
    const supabase = createSupabaseServerClient();
    if (linked) {
      const { data: found, error } = await supabase.rpc("submit_partner_details", {
        p_token: token,
        p_details: normalizeRecord(parsed.data),
      });
      if (error) throw error;
      if (!found) {
        return { status: "error", message: "This link has expired or isn't valid. Please contact Gen2X for a new one." };
      }
    } else {
      // id, status, detail_token and created_at are set by the database.
      const { error } = await supabase.from("partners").insert(normalizeRecord(parsed.data));
      if (error) throw error;
    }
  } catch (err) {
    console.error("[partner-application] save failed", err);
    return {
      status: "error",
      message: "Something went wrong on our end and your application wasn't saved. Please try again in a moment.",
      values: raw,
    };
  }

  return { status: "success" };
}
