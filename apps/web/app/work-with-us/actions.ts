"use server";

import { clientDetailsSchema, clientIntroSchema, clientProjectSchema } from "@/lib/forms/client-intake";
import type { SubmitState } from "@/lib/forms/shared";
import { submitDetailsByToken, submitForm } from "@/lib/forms/submit";

export async function submitClientIntro(_prev: SubmitState, formData: FormData): Promise<SubmitState> {
  return submitForm("clients", clientIntroSchema, formData);
}

/** With a follow-up link, adds the project to the existing lead. Without one, creates a new lead. */
export async function submitClientDetails(_prev: SubmitState, formData: FormData): Promise<SubmitState> {
  if (formData.has("detail_token")) {
    return submitDetailsByToken("submit_client_details", clientProjectSchema, formData);
  }
  return submitForm("clients", clientDetailsSchema, formData);
}
