import { z } from "zod";
import { requiredPick as pick, requiredText as required, sourceTag, values, type Option } from "@/lib/forms/shared";

/** Grouped by pipeline stage so they line up with what clients ask for. */
export const EXPERTISE_OPTIONS = [
  { value: "discovery", label: "Discovery and target validation" },
  { value: "preclinical", label: "Preclinical and IND-enabling studies" },
  { value: "cmc", label: "CMC, process development and manufacturing" },
  { value: "clinical", label: "Clinical operations" },
  { value: "regulatory", label: "Regulatory strategy and submissions" },
  { value: "quality", label: "Quality and compliance (GxP)" },
  { value: "business_development", label: "Business development and licensing" },
  { value: "commercial", label: "Market access and commercialization" },
] as const satisfies readonly Option[];

export const DEAL_SIZE_OPTIONS = [
  { value: "under_50k", label: "Under $50K" },
  { value: "50k_150k", label: "$50K – $150K" },
  { value: "150k_500k", label: "$150K – $500K" },
  { value: "500k_1m", label: "$500K – $1M" },
  { value: "over_1m", label: "Over $1M" },
] as const satisfies readonly Option[];

export const AVAILABILITY_OPTIONS = [
  { value: "now", label: "Taking new projects now" },
  { value: "1_3_months", label: "Available in 1 – 3 months" },
  { value: "limited", label: "Limited capacity" },
  { value: "not_now", label: "Not taking projects right now" },
] as const satisfies readonly Option[];

export const GEOGRAPHIC_FOCUS_OPTIONS = [
  { value: "san_diego", label: "San Diego" },
  { value: "california", label: "California" },
  { value: "us", label: "United States" },
  { value: "north_america", label: "North America" },
  { value: "europe", label: "Europe" },
  { value: "asia_pacific", label: "Asia-Pacific" },
  { value: "global", label: "Global" },
] as const satisfies readonly Option[];

/** Fields that can hold several values (checkbox groups). Everything else is a single string. */
export const MULTI_VALUE_FIELDS = ["expertise"] as const;

const optionalText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer.`)
    .optional()
    .transform((v) => (v ? v : null));

/** What the partner offers. A follow-up link (/partner-with-us?t=) saves only these onto the existing partner. */
export const partnerDetailsSchema = z.object({
  expertise: z
    .array(z.enum(values(EXPERTISE_OPTIONS), { error: "Please choose from the listed areas." }), {
      error: "Please choose at least one area.",
    })
    .min(1, "Please choose at least one area."),
  capabilities: required("Capabilities", 4000),
  previous_engagements: optionalText("Previous engagements", 4000),
  preferred_deal_size: pick("Please choose a typical engagement size.", DEAL_SIZE_OPTIONS),
  availability: pick("Please choose your availability.", AVAILABILITY_OPTIONS),
  geographic_focus: pick("Please choose a geographic focus.", GEOGRAPHIC_FOCUS_OPTIONS),
});

/** Full application without a link: a new partner. */
export const partnerApplicationSchema = z
  .object({
    contact_name: required("Name", 120),
    company_name: required("Organization", 160),
    email: z
      .string({ error: "Email is required." })
      .trim()
      .toLowerCase()
      .pipe(z.email("Please enter a valid email address.")),
    source: sourceTag(),
  })
  .extend(partnerDetailsSchema.shape);

export type PartnerApplication = z.output<typeof partnerApplicationSchema>;
export type PartnerApplicationField = keyof z.input<typeof partnerApplicationSchema>;
export type PartnerFieldErrors = Partial<Record<PartnerApplicationField, string[]>>;
