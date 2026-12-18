import { z } from "zod";
import { normalizeRecord } from "@/lib/intake/normalize";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { FieldErrors, SubmitState } from "./shared";

/** Hidden field real people never see. Bots that fill every input get a fake success. */
const HONEYPOT = "hp_field";

/** Follow-up forms carry this hidden field. It picks the existing row to update. */
const TOKEN = "detail_token";

const isToken = (token: string | undefined): token is string => z.uuid().safeParse(token).success;

const LINK_INVALID: SubmitState = {
  status: "error",
  message: "This link has expired or isn't valid. Please contact Gen2X for a new one.",
};

type Parsed = { ok: true; data: Record<string, unknown>; token?: string } | { ok: false; state: SubmitState };

function parseForm(schema: z.ZodType<Record<string, unknown>>, formData: FormData): Parsed {
  const raw: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string" && !key.startsWith("$ACTION")) raw[key] = value;
  }

  if (raw[HONEYPOT]) return { ok: false, state: { status: "success" } };
  delete raw[HONEYPOT];

  const token = raw[TOKEN] || undefined;
  delete raw[TOKEN];

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      state: {
        status: "error",
        message: "Please fix the highlighted fields.",
        fieldErrors: z.flattenError(parsed.error).fieldErrors as FieldErrors,
        values: raw,
      },
    };
  }

  return { ok: true, data: parsed.data, token };
}

const saveFailed = (values: FormData): SubmitState => ({
  status: "error",
  message: "Something went wrong on our end and your details weren't saved. Please try again in a moment.",
  values: Object.fromEntries([...values.entries()].filter((e): e is [string, string] => typeof e[1] === "string")),
});

/**
 * Validate a submitted form and insert it as one new row in `table`.
 * Pass `id` (from crypto.randomUUID()) when the server needs the new row's id afterwards: the public
 * role can insert but not read back, so the server picks the id up front.
 */
export async function submitForm(
  table: "clients" | "partners",
  schema: z.ZodType<Record<string, unknown>>,
  formData: FormData,
  id?: string,
): Promise<SubmitState> {
  const result = parseForm(schema, formData);
  if (!result.ok) return result.state;

  try {
    const supabase = createSupabaseServerClient();
    // status, detail_token and created_at are set by the database; id too unless the caller chose one.
    const { error } = await supabase.from(table).insert({ ...normalizeRecord(result.data), ...(id ? { id } : {}) });
    if (error) throw error;
  } catch (err) {
    console.error(`[${table}-intake] insert failed`, err);
    return saveFailed(formData);
  }

  return { status: "success" };
}

/**
 * Validate a follow-up form and save it onto the row its link points to.
 * `rpc` is a database function that takes (p_token, p_details) and returns false for an unknown token.
 */
export async function submitDetailsByToken(
  rpc: "submit_client_details" | "submit_partner_details",
  schema: z.ZodType<Record<string, unknown>>,
  formData: FormData,
): Promise<SubmitState> {
  const result = parseForm(schema, formData);
  if (!result.ok) return result.state;
  if (!isToken(result.token)) return LINK_INVALID;

  try {
    const supabase = createSupabaseServerClient();
    const { data: found, error } = await supabase.rpc(rpc, { p_token: result.token, p_details: normalizeRecord(result.data) });
    if (error) throw error;
    if (!found) return LINK_INVALID;
  } catch (err) {
    console.error(`[${rpc}] update failed`, err);
    return saveFailed(formData);
  }

  return { status: "success" };
}

/** Look up who a follow-up link belongs to. Returns null for a missing or unknown token. */
export async function getDetailRequest(
  rpc: "get_client_detail_request" | "get_partner_detail_request",
  token: string | undefined,
): Promise<{ company_name: string; contact_name: string } | null> {
  if (!isToken(token)) return null;
  try {
    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase.rpc(rpc, { p_token: token });
    if (error) throw error;
    return (data as { company_name: string; contact_name: string }[])[0] ?? null;
  } catch (err) {
    console.error(`[${rpc}] lookup failed`, err);
    return null;
  }
}
