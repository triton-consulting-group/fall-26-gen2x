import { z } from "zod";

/** A dropdown option: `value` is what we store, `label` is what people see. */
export type Option = { value: string; label: string };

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

const values = <T extends readonly Option[]>(options: T) =>
  options.map((o) => o.value) as [T[number]["value"], ...T[number]["value"][]];

const required = (label: string, max: number) =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(1, `${label} is required.`)
    .max(max, `${label} must be ${max} characters or fewer.`);

const pick = (message: string, options: readonly Option[]) => z.enum(values(options), { error: message });

export const clientIntakeSchema = z.object({
  name: required("Name", 120),
  company: required("Company", 160),
  email: z
    .string({ error: "Email is required." })
    .trim()
    .toLowerCase()
    .pipe(z.email("Please enter a valid email address.")),
  phone: z
    .string()
    .trim()
    .max(40, "Phone number is too long.")
    .refine((v) => v === "" || /^[+\d\s().-]{7,}$/.test(v), "Please enter a valid phone number.")
    .optional()
    .transform((v) => (v ? v : null)),
  industry: pick("Please choose an industry.", INDUSTRY_OPTIONS),
  project_scope: required("Project scope", 4000),
  budget_range: pick("Please choose a budget range.", BUDGET_OPTIONS),
  timeline: pick("Please choose a timeline.", TIMELINE_OPTIONS),
  technical_requirements: z
    .string()
    .trim()
    .max(4000, "Technical requirements must be 4000 characters or fewer.")
    .optional()
    .transform((v) => (v ? v : null)),
});

export type ClientIntake = z.output<typeof clientIntakeSchema>;
export type ClientIntakeField = keyof z.input<typeof clientIntakeSchema>;
export type FieldErrors = Partial<Record<ClientIntakeField, string[]>>;
