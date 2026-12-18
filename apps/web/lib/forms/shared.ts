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

/**
 * Where a lead came from, read from `?src=` on the form URL (e.g. a conference QR code).
 * Anything that isn't a short tag is dropped rather than rejected, so a bad link never blocks a submission.
 */
export const sourceTag = () =>
  z
    .string()
    .optional()
    .transform((v) => {
      const tag = v?.trim().toLowerCase();
      return tag && /^[a-z0-9_-]{1,60}$/.test(tag) ? tag : null;
    });

/** Props of a form page. Next passes search params as a promise. */
export type FormPageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Read `?src=` and `?t=` from a page's search params. */
export async function readFormParams(searchParams: FormPageProps["searchParams"]) {
  const params = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return { source: first(params.src), token: first(params.t) };
}

/** Optional dropdown. Blank becomes null in the database. */
export const optionalPick = (options: readonly Option[]) =>
  z
    .union([z.literal(""), z.enum(values(options))])
    .optional()
    .transform((v) => (v ? v : null));
