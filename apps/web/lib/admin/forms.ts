import { z } from "zod";
import { BUDGET_OPTIONS, INDUSTRY_OPTIONS, TIMELINE_OPTIONS } from "@/lib/forms/client-intake";
import {
  AVAILABILITY_OPTIONS,
  DEAL_SIZE_OPTIONS,
  EXPERTISE_OPTIONS,
  GEOGRAPHIC_FOCUS_OPTIONS,
} from "@/lib/forms/partner-application";
import { CLIENT_STATUSES, INTRO_OUTCOMES, MATCH_STATUSES, PARTNER_RATINGS, PARTNER_STATUSES } from "./schema";
import { requiredPick as pick, requiredText as required, values, type Option } from "@/lib/forms/shared";

/** Admin edits may leave a field blank; blanks are stored as null. */
const optionalText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer.`)
    .optional()
    .transform((v) => (v ? v : null));

const optionalPick = (options: readonly Option[]) =>
  z
    .union([z.literal(""), z.enum(values(options))])
    .optional()
    .transform((v) => (v ? v : null));

const email = z.string({ error: "Email is required." }).trim().toLowerCase().pipe(z.email("Please enter a valid email address."));

const money = z
  .string()
  .trim()
  .optional()
  .transform((v, ctx) => {
    if (!v) return null;
    const n = Number(v.replace(/[$,\s]/g, ""));
    if (!Number.isFinite(n) || n < 0) {
      ctx.addIssue({ code: "custom", message: "Enter a dollar amount, like 25000." });
      return z.NEVER;
    }
    return n;
  });

export const adminClientSchema = z.object({
  company_name: required("Company", 160),
  contact_name: required("Name", 120),
  email,
  industry: pick("Please choose an industry.", INDUSTRY_OPTIONS),
  project_scope: optionalText("Project scope", 4000),
  budget_range: optionalPick(BUDGET_OPTIONS),
  timeline: optionalPick(TIMELINE_OPTIONS),
  technical_requirements: optionalText("Technical requirements", 4000),
  status: pick("Please choose a status.", CLIENT_STATUSES),
});

export const adminPartnerSchema = z.object({
  company_name: required("Organization", 160),
  contact_name: required("Name", 120),
  email,
  expertise: z.array(z.enum(values(EXPERTISE_OPTIONS))).default([]),
  capabilities: optionalText("Capabilities", 4000),
  previous_engagements: optionalText("Previous engagements", 4000),
  availability: optionalPick(AVAILABILITY_OPTIONS),
  preferred_deal_size: optionalPick(DEAL_SIZE_OPTIONS),
  geographic_focus: optionalPick(GEOGRAPHIC_FOCUS_OPTIONS),
  rating: optionalPick(PARTNER_RATINGS).transform((v) => (v ? Number(v) : null)),
  rating_note: optionalText("Rating note", 1000),
  status: pick("Please choose a status.", PARTNER_STATUSES),
});

export const adminIntroSchema = z.object({
  email_draft: optionalText("Draft", 10000),
  sent_at: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? new Date(`${v}T12:00:00Z`).toISOString() : null)),
  outcome: optionalPick(INTRO_OUTCOMES),
  deal_value: money,
  referral_fee: money,
});

export const partnerStatusSchema = z.enum(values(PARTNER_STATUSES));
export const matchStatusSchema = z.enum(values(MATCH_STATUSES));

export type AdminFieldErrors = Record<string, string[] | undefined>;

export type AdminFormState =
  | { status: "idle" }
  | { status: "saved"; message: string }
  | { status: "error"; message: string; fieldErrors?: AdminFieldErrors };

/** Collect FormData into plain values; `multi` keys keep every value (checkbox groups). */
export function readForm(formData: FormData, multi: readonly string[] = []) {
  const raw: Record<string, string | string[]> = {};
  for (const key of new Set(formData.keys())) {
    if (key.startsWith("$ACTION")) continue;
    const all = formData.getAll(key).filter((v): v is string => typeof v === "string");
    raw[key] = multi.includes(key) ? all : (all[0] ?? "");
  }
  for (const key of multi) raw[key] ??= [];
  return raw;
}
