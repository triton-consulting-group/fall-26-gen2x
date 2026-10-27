import { z } from "zod";

/** A dropdown option: `value` is what we store, `label` is what people see. */
export type Option = { value: string; label: string };

export type FieldErrors = Partial<Record<string, string[]>>;

export type SubmitState =
  | { status: "idle" }
  | { status: "success" }
  | { status: "error"; message: string; fieldErrors?: FieldErrors; values?: Record<string, string> };

export const values = <T extends readonly Option[]>(options: T) =>
  options.map((o) => o.value) as [T[number]["value"], ...T[number]["value"][]];

/** Required free text. */
export const requiredText = (label: string, max: number) =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(1, `${label} is required.`)
    .max(max, `${label} must be ${max} characters or fewer.`);

/** Optional free text. Blank becomes null in the database. */
export const optionalText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer.`)
    .optional()
    .transform((v) => (v ? v : null));

/** Required email, stored lowercase. */
export const email = () =>
  z
    .string({ error: "Email is required." })
    .trim()
    .toLowerCase()
    .pipe(z.email("Please enter a valid email address."));

/** Required dropdown. */
export const requiredPick = (message: string, options: readonly Option[]) =>
  z.enum(values(options), { error: message });

/** Optional dropdown. Blank becomes null in the database. */
export const optionalPick = (options: readonly Option[]) =>
  z
    .union([z.literal(""), z.enum(values(options))])
    .optional()
    .transform((v) => (v ? v : null));
