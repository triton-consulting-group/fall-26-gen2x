import { z } from "zod";
import { email, optionalText, requiredPick, requiredText, sourceTag, type Option } from "./shared";

export const INDUSTRY_OPTIONS = [
  { value: "biotech", label: "Biotech" },
  { value: "pharma", label: "Pharma" },
  { value: "medical_device", label: "Medical device" },
  { value: "diagnostics", label: "Diagnostics" },
  { value: "digital_health", label: "Digital health" },
  { value: "other", label: "Other" },
] as const satisfies readonly Option[];

export const BUDGET_OPTIONS = [
  { value: "under_50k", label: "Under $50K" },
  { value: "50k_150k", label: "$50K – $150K" },
  { value: "150k_500k", label: "$150K – $500K" },
  { value: "500k_1m", label: "$500K – $1M" },
  { value: "over_1m", label: "Over $1M" },
  { value: "not_sure", label: "Not sure yet" },
] as const satisfies readonly Option[];

export const TIMELINE_OPTIONS = [
  { value: "asap", label: "As soon as possible (under 1 month)" },
  { value: "1_3_months", label: "1 – 3 months" },
  { value: "3_6_months", label: "3 – 6 months" },
  { value: "6_plus_months", label: "6+ months" },
  { value: "exploring", label: "Just exploring" },
] as const satisfies readonly Option[];

// Keys match the columns of the Supabase `clients` table.

/** Intro client form (/work-with-us): first contact, before a project exists. */
export const clientIntroSchema = z.object({
  company_name: requiredText("Company", 160),
  contact_name: requiredText("Name", 120),
  email: email(),
  industry: requiredPick("Please choose an industry.", INDUSTRY_OPTIONS),
  source: sourceTag(),
});

/** Project fields, sent later once a lead has a project. A follow-up link saves only these onto the existing lead. */
export const clientProjectSchema = z.object({
  project_scope: requiredText("Project scope", 4000),
  budget_range: requiredPick("Please choose a budget range.", BUDGET_OPTIONS),
  timeline: requiredPick("Please choose a timeline.", TIMELINE_OPTIONS),
  technical_requirements: optionalText("Technical requirements", 4000),
});

/** Detailed client form (/work-with-us/project-details) without a link: a new lead with a project. */
export const clientDetailsSchema = clientIntroSchema.extend(clientProjectSchema.shape);
