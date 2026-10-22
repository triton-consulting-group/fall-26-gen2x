"use server";

import { z } from "zod";
import { clientIntakeSchema, type FieldErrors } from "@/lib/forms/client-intake";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type SubmitState =
  | { status: "idle" }
  | { status: "success" }
  | { status: "error"; message: string; fieldErrors?: FieldErrors; values?: Record<string, string> };

/** Hidden field real people never see. Bots that fill every input get a fake success. */
const HONEYPOT = "website";

export async function submitClientIntake(_prev: SubmitState, formData: FormData): Promise<SubmitState> {
  const raw: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string" && !key.startsWith("$ACTION")) raw[key] = value;
  }

  if (raw[HONEYPOT]) return { status: "success" };
  delete raw[HONEYPOT];

  const parsed = clientIntakeSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors as FieldErrors,
      values: raw,
    };
  }

  try {
    const supabase = createSupabaseServerClient();
    // id, status and created_at are set by the database.
    const { error } = await supabase.from("clients").insert(parsed.data);
    if (error) throw error;
  } catch (err) {
    console.error("[client-intake] insert failed", err);
    return {
      status: "error",
      message: "Something went wrong on our end and your details weren't saved. Please try again in a moment.",
      values: raw,
    };
  }

  return { status: "success" };
}
