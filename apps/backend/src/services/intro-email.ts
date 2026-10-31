import type { SendEmail } from "../lib/email.js";
import { introEmailSchema, type IntroEmailInput } from "../validators/intro-email.js";

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Plain text to simple HTML: blank lines become paragraphs, single line breaks become <br>. */
export function textToHtml(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("\n");
}

/**
 * Sends one introduction email to both the client and the partner, so they can reply-all to each other.
 * Replies also go to Gen2X when EMAIL_REPLY_TO is set.
 */
export async function sendIntroEmail(input: IntroEmailInput, sendEmail: SendEmail): Promise<{ id: string }> {
  const intro = introEmailSchema.parse(input);
  return sendEmail({
    to: [intro.client.email, intro.partner.email],
    subject: intro.subject,
    text: intro.body,
    html: textToHtml(intro.body),
    idempotencyKey: intro.introductionId ? `intro-${intro.introductionId}` : undefined,
  });
}
