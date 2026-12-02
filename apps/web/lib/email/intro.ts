// Draft and send an intro from the connected Gen2X Gmail inbox. The email goes to the client and
// the partner contacts, with the subject the intro editor shows.

import type { SupabaseClient } from "@supabase/supabase-js";
import { gmailSession } from "./connection.ts";
import { saveDraft, sendDraft } from "./gmail.ts";
import { introRecipients, introSubject, type Party } from "./intro-format.ts";

type IntroForEmail = {
  id: string;
  gmail_draft_id: string | null;
  gmail_message_id: string | null;
  sent_at: string | null;
  match: { client: Party; partner: Party } | null;
};

export type IntroEmailResult = { ok: true; message: string } | { ok: false; message: string };

/** Save the draft in Gmail (`send: false`) or send it (`send: true`), and record what happened. */
export async function deliverIntro(db: SupabaseClient, id: string, body: string, send: boolean): Promise<IntroEmailResult> {
  const { data, error } = await db
    .from("introductions")
    .select(
      "id, gmail_draft_id, gmail_message_id, sent_at, match:matches(client:clients(company_name, contact_name, email), partner:partners(company_name, contact_name, email))",
    )
    .eq("id", id)
    .single();
  if (error?.code === "42703") return { ok: false, message: "Run the gmail_intro_sending migration before sending from Gmail." };
  if (error) throw error;
  const intro = data as unknown as IntroForEmail;
  if (intro.gmail_message_id) return { ok: false, message: "This intro was already sent from Gmail." };
  if (intro.sent_at) return { ok: false, message: "This intro is already recorded as sent, so it wasn't emailed again." };

  const to = introRecipients(intro.match?.client ?? null, intro.match?.partner ?? null);
  if (!to) return { ok: false, message: "Both the client and the partner need a valid email address before the intro can go out." };

  let session;
  try {
    session = await gmailSession(db);
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
  const email = { from: session.email, to, subject: introSubject(intro.match?.client?.company_name, intro.match?.partner?.company_name), body };

  // The latest wording always goes into the draft first, so what's sent is what the admin sees.
  const draft = await saveDraft(session.token, email, intro.gmail_draft_id);
  if (!send) {
    const { error: saveError } = await db.from("introductions").update({ email_draft: body, gmail_draft_id: draft.id }).eq("id", id);
    if (saveError) throw saveError;
    return { ok: true, message: `Draft saved in ${session.email}. You can review it in Gmail or send it from here.` };
  }

  const sent = await sendDraft(session.token, draft.id);
  const { error: sentError } = await db
    .from("introductions")
    .update({
      email_draft: body,
      final_email: body,
      sent_at: new Date().toISOString(),
      gmail_draft_id: null,
      gmail_message_id: sent.id,
      sent_from: session.email,
    })
    .eq("id", id);
  if (sentError) throw sentError;
  return { ok: true, message: `Sent from ${session.email} to both contacts.` };
}
