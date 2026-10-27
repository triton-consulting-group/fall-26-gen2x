"use server";

import { partnerIntroSchema } from "@/lib/forms/partner-intake";
import type { SubmitState } from "@/lib/forms/shared";
import { submitForm } from "@/lib/forms/submit";

export async function submitPartnerIntro(_prev: SubmitState, formData: FormData): Promise<SubmitState> {
  return submitForm("partners", partnerIntroSchema, formData);
}
