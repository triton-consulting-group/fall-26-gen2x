"use server";

import { after } from "next/server";
import { z } from "zod";
import { clientDetailsSchema, clientIntroSchema, clientProjectSchema } from "@/lib/forms/client-intake";
import type { SubmitState } from "@/lib/forms/shared";
import { submitDetailsByToken, submitForm } from "@/lib/forms/submit";
import { runMatchForNewClient } from "@/lib/matching/service";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function submitClientIntro(_prev: SubmitState, formData: FormData): Promise<SubmitState> {
  // No auto-matching here: the short intro has no project details to score against yet.
  return submitForm("clients", clientIntroSchema, formData);
}

/**
 * With a follow-up link, adds the project to the existing lead. Without one, creates a new lead.
 * Either way, once the project is saved, the client's first match run starts after the response
 * (SOW: a new client produces matches through Claude). The visitor never waits on it or sees it.
 */
export async function submitClientDetails(_prev: SubmitState, formData: FormData): Promise<SubmitState> {
  const token = formData.get("detail_token");
  if (formData.has("detail_token")) {
    const state = await submitDetailsByToken("submit_client_details", clientProjectSchema, formData);
    // A bot that trips the honeypot also gets "success" with nothing saved, so check the token here too.
    if (state.status === "success" && z.uuid().safeParse(token).success) {
      matchInBackground(async () => {
        const { data, error } = await createSupabaseAdminClient().from("clients").select("id").eq("detail_token", token as string).maybeSingle();
        if (error) throw error;
        return (data?.id as string | undefined) ?? null;
      });
    }
    return state;
  }

  const id = crypto.randomUUID();
  const state = await submitForm("clients", clientDetailsSchema, formData, id);
  if (state.status === "success") matchInBackground(async () => id);
  return state;
}

/** Runs after the response is sent. Failures are logged; an admin can always use Run matching. */
function matchInBackground(findClientId: () => Promise<string | null>) {
  after(async () => {
    try {
      const clientId = await findClientId();
      if (!clientId) return;
      const result = await runMatchForNewClient(clientId);
      // client_not_found: a honeypot "success" saved no row, so there is nothing to match.
      if (!result.ok && result.reason !== "already_matched" && result.reason !== "client_not_found") {
        console.error("[auto-match] no matches saved", clientId, result.reason, result.message);
      }
    } catch (err) {
      console.error("[auto-match] failed", err);
    }
  });
}
