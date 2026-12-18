/**
 * Row shapes for the Match.Bio tables, taken from the team's architecture doc.
 * The live tables were created by hand in the Supabase dashboard, so if a column name
 * differs there, fix it here (and in supabase/migrations/…_core_tables.sql) first.
 */

import type { Option } from "@/lib/forms/shared";

export const CLIENT_STATUSES = [
  { value: "new", label: "New lead" },
  { value: "details_requested", label: "Details requested" },
  { value: "details_received", label: "Details received" },
  { value: "matching", label: "Matching" },
  { value: "matched", label: "Matched" },
  { value: "closed", label: "Closed" },
] as const satisfies readonly Option[];

export const PARTNER_RATINGS = [
  { value: "5", label: "5 – Excellent" },
  { value: "4", label: "4 – Good" },
  { value: "3", label: "3 – Okay" },
  { value: "2", label: "2 – Weak" },
  { value: "1", label: "1 – Poor" },
] as const satisfies readonly Option[];

export const PARTNER_STATUSES = [
  { value: "pending", label: "Applied" },
  { value: "reviewing", label: "Reviewing" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
] as const satisfies readonly Option[];

export const MATCH_STATUSES = [
  { value: "suggested", label: "Awaiting review" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
] as const satisfies readonly Option[];

export const INTRO_OUTCOMES = [
  { value: "in_progress", label: "In progress" },
  { value: "won", label: "Deal signed" },
  { value: "lost", label: "No deal" },
  { value: "no_response", label: "No response" },
] as const satisfies readonly Option[];

export type ClientStatus = (typeof CLIENT_STATUSES)[number]["value"];
export type PartnerStatus = (typeof PARTNER_STATUSES)[number]["value"];
export type MatchStatus = (typeof MATCH_STATUSES)[number]["value"];
export type IntroOutcome = (typeof INTRO_OUTCOMES)[number]["value"];

export type ClientRow = {
  id: string;
  company_name: string;
  contact_name: string;
  email: string;
  industry: string | null;
  project_scope: string | null;
  budget_range: string | null;
  timeline: string | null;
  technical_requirements: string | null;
  /** Where the public dossier lookups start. Null until set or guessed from the email domain. */
  website: string | null;
  /** Where the lead came from (?src= on the form link). Migration 20261218120000_detail_links_and_source. */
  source?: string | null;
  /** Private key for the follow-up form link (/work-with-us/project-details?t=…). */
  detail_token?: string | null;
  status: ClientStatus;
  created_at: string;
};

export type PartnerRow = {
  id: string;
  company_name: string;
  contact_name: string;
  email: string;
  expertise: string[] | null;
  capabilities: string | null;
  /** Past projects the partner listed on its application. Older partners have this inside capabilities. */
  previous_engagements?: string | null;
  availability: string | null;
  preferred_deal_size: string | null;
  geographic_focus: string | null;
  website: string | null;
  /** Where the lead came from (?src= on the form link). */
  source?: string | null;
  /** Private key for the follow-up form link (/partner-with-us?t=…). */
  detail_token?: string | null;
  /** Gen2X's own 1-5 rating (migration 20261204120000_partner_rating). Null = not rated. */
  rating?: number | null;
  rating_note?: string | null;
  status: PartnerStatus;
  created_at: string;
};

export type MatchRunRow = {
  id: string;
  client_id: string;
  extra_context: string | null;
  model: string | null;
  prompt_version: string | null;
  created_at: string;
};

export type MatchRow = {
  id: string;
  client_id: string;
  partner_id: string;
  run_id: string;
  fit_score: number | null;
  match_rationale: string | null;
  // The four fields below are null on matches created before fit scoring existed.
  /** Per-criterion 0-10 scores and reasons from the fit-score prompt. See lib/matching/run-match.ts. */
  criterion_scores: Record<string, { score: number | null; reason: string }> | null;
  /** Links to dossier_facts rows ({ criterion, ref, fact_id, kind }). */
  evidence: { criterion: string; ref: string; fact_id: string; kind: "public" | "private" }[] | null;
  risks: { risk: string; evidence: string[] }[] | null;
  questions: string[] | null;
  status: MatchStatus;
  created_at: string;
};

export type IntroductionRow = {
  id: string;
  match_id: string;
  email_draft: string | null;
  final_email: string | null;
  sent_at: string | null;
  outcome: IntroOutcome | null;
  deal_value: number | null;
  referral_fee: number | null;
  created_at: string;
};

/**
 * partners.expertise is a text column, so the list of expertise values is stored comma-separated.
 * Convert at the database boundary; the app works with string[]. Writes go through
 * normalizeRecord (lib/intake/normalize.ts), which joins the list.
 */
export function expertiseFromDb(value: string | string[] | null | undefined): string[] {
  if (Array.isArray(value)) return value;
  return value ? value.split(",").map((v) => v.trim()).filter(Boolean) : [];
}

/** Label for a stored option value, falling back to the raw value. */
export function labelFor(options: readonly Option[], value: string | null | undefined) {
  if (!value) return "—";
  return options.find((o) => o.value === value)?.label ?? value;
}
