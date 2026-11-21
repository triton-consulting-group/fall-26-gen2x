"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { addPrivateNote, deletePrivateNote, updatePrivateNote } from "@/lib/admin/private-notes-store";
import { addPrivateNoteSchema, deletePrivateNoteSchema, updatePrivateNoteSchema } from "@/lib/admin/private-notes";
import { readForm, type AdminFieldErrors, type AdminFormState } from "@/lib/admin/forms";

function invalid(error: z.ZodError): AdminFormState {
  return {
    status: "error",
    message: "Please fix the highlighted fields.",
    fieldErrors: z.flattenError(error).fieldErrors as AdminFieldErrors,
  };
}

function saved(type: "client" | "partner", id: string, message: string): AdminFormState {
  revalidatePath(`/admin/${type}s/${id}`);
  revalidatePath("/admin", "layout");
  return { status: "saved", message };
}

export async function addPrivateNoteAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const parsed = addPrivateNoteSchema.safeParse(readForm(formData));
  if (!parsed.success) return invalid(parsed.error);
  const { company_type: type, company_id: id, fact } = parsed.data;
  const result = await addPrivateNote(type, id, fact);
  if (!result.ok) return { status: "error", message: result.message };
  return saved(type, id, "Private note added.");
}

export async function updatePrivateNoteAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const parsed = updatePrivateNoteSchema.safeParse(readForm(formData));
  if (!parsed.success) return invalid(parsed.error);
  const { company_type: type, company_id: companyId, id, fact } = parsed.data;
  const result = await updatePrivateNote(type, companyId, id, fact);
  if (!result.ok) return { status: "error", message: result.message };
  return saved(type, companyId, "Private note saved.");
}

export async function deletePrivateNoteAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const parsed = deletePrivateNoteSchema.safeParse(readForm(formData));
  if (!parsed.success) return { status: "error", message: "Unknown note." };
  const { company_type: type, company_id: companyId, id } = parsed.data;
  const result = await deletePrivateNote(type, companyId, id);
  if (!result.ok) return { status: "error", message: result.message };
  return saved(type, companyId, "Private note removed.");
}
