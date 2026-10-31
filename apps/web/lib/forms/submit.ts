import { z } from "zod";
import { normalizeRecord } from "@/lib/intake/normalize";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { FieldErrors, SubmitState } from "./shared";

/** Hidden field real people never see. Bots that fill every input get a fake success. */
const HONEYPOT = "hp_field";

/** Validate a submitted form and insert it as one new row in `table`. */
export async function submitForm(
  table: "clients" | "partners",
  schema: z.ZodType<Record<string, unknown>>,
  formData: FormData,
): Promise<SubmitState> {
  const raw: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string" && !key.startsWith("$ACTION")) raw[key] = value;
  }

  if (raw[HONEYPOT]) return { status: "success" };
  delete raw[HONEYPOT];

  const parsed = schema.safeParse(raw);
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
    const { error } = await supabase.from(table).insert(normalizeRecord(parsed.data));
    if (error) throw error;
  } catch (err) {
    console.error(`[${table}-intake] insert failed`, err);
    return {
      status: "error",
      message: "Something went wrong on our end and your details weren't saved. Please try again in a moment.",
      values: raw,
    };
  }

  return { status: "success" };
}
