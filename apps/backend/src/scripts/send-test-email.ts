/**
 * Sends one test email to check that Resend and the Gen2X sending domain are set up.
 * Usage (from apps/backend): npm run email:test -- you@example.com
 */
import "dotenv/config";
import { createEmailSender, emailConfigFromEnv } from "../lib/email.js";

const to = process.argv[2];
if (!to) {
  console.error("Usage: npm run email:test -- you@example.com");
  process.exit(1);
}

const config = emailConfigFromEnv();
const sendEmail = createEmailSender(config);

try {
  const { id } = await sendEmail({
    to: [to],
    subject: "Gen2X test email",
    text: "This is a test email from the Match.Bio platform. If you received it, email sending is set up correctly.",
  });
  console.log(`Sent from ${config.from} to ${to}. Resend email id: ${id}`);
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}
