"use server";

import { clientDetailsSchema, clientIntroSchema } from "@/lib/forms/client-intake";
import type { SubmitState } from "@/lib/forms/shared";
import { submitForm } from "@/lib/forms/submit";

export async function submitClientIntro(_prev: SubmitState, formData: FormData): Promise<SubmitState> {
  return submitForm("clients", clientIntroSchema, formData);
}

export async function submitClientDetails(_prev: SubmitState, formData: FormData): Promise<SubmitState> {
  return submitForm("clients", clientDetailsSchema, formData);
}
