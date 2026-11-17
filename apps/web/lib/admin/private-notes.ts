import { z } from "zod";

/** Rows Stephane adds by hand. Not a public dossier fact, and not a Folk or Slack import. */
export const PRIVATE_NOTE = {
  kind: "private",
  source: "note",
  category: "note",
} as const;

export const companyTypeSchema = z.enum(["client", "partner"]);
export type CompanyType = z.infer<typeof companyTypeSchema>;

export const privateNoteText = z
  .string()
  .trim()
  .min(1, "Write the note.")
  .max(2000, "Note must be 2000 characters or fewer.");

const companyTarget = {
  company_type: companyTypeSchema,
  company_id: z.uuid("Unknown company."),
};

export const addPrivateNoteSchema = z.object({
  ...companyTarget,
  fact: privateNoteText,
});

export const updatePrivateNoteSchema = addPrivateNoteSchema.extend({
  id: z.uuid("Unknown note."),
});

export const deletePrivateNoteSchema = z.object({
  ...companyTarget,
  id: z.uuid("Unknown note."),
});

export type PrivateNote = {
  id: string;
  company_type: CompanyType;
  company_id: string;
  fact: string;
  created_at: string;
};

/** The dossier_facts columns for one manual private note. `source` is `note`, never `manual`. */
export function privateNoteWrite(fact: string) {
  return {
    ...PRIVATE_NOTE,
    fact,
    source_url: null,
    data: {},
    edited: true,
  };
}

export function companyTable(type: CompanyType) {
  return type === "client" ? "clients" : "partners";
}

export function missingDossierTable(error: { code?: string } | null) {
  return error?.code === "42P01" || error?.code === "PGRST205";
}
