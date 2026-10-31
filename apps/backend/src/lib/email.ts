import { Resend } from "resend";

/** One outgoing email. `text` is required so every email has a plain-text version. */
export type EmailMessage = {
  to: string[];
  subject: string;
  text: string;
  html?: string;
  cc?: string[];
  replyTo?: string;
  /** Resend ignores a repeat send with the same key, so a double click can't send twice. */
  idempotencyKey?: string;
};

/** The part of the Resend client we use. Lets tests pass in a fake. */
export type EmailTransport = Pick<Resend, "emails">;

export class EmailError extends Error {
  constructor(
    message: string,
    readonly statusCode: number | null = null,
  ) {
    super(message);
    this.name = "EmailError";
  }
}

export type EmailConfig = { apiKey: string; from: string; replyTo?: string };

/** Reads email settings from the environment. Throws if a required one is missing. */
export function emailConfigFromEnv(env: NodeJS.ProcessEnv = process.env): EmailConfig {
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.EMAIL_FROM?.trim();
  if (!apiKey) throw new EmailError("RESEND_API_KEY is not set. Add it to apps/backend/.env.");
  if (!from) throw new EmailError("EMAIL_FROM is not set. Add it to apps/backend/.env.");
  return { apiKey, from, replyTo: env.EMAIL_REPLY_TO?.trim() || undefined };
}

/** Builds a sender bound to one "from" address. Pass `transport` in tests. */
export function createEmailSender(config: EmailConfig, transport: EmailTransport = new Resend(config.apiKey)) {
  return async function sendEmail(message: EmailMessage): Promise<{ id: string }> {
    const { data, error } = await transport.emails.send(
      {
        from: config.from,
        to: message.to,
        cc: message.cc,
        replyTo: message.replyTo ?? config.replyTo,
        subject: message.subject,
        text: message.text,
        html: message.html,
      },
      message.idempotencyKey ? { idempotencyKey: message.idempotencyKey } : undefined,
    );
    if (error || !data) {
      throw new EmailError(`Email was not sent: ${error?.message ?? "no response from Resend"}`, error?.statusCode ?? null);
    }
    return { id: data.id };
  };
}

export type SendEmail = ReturnType<typeof createEmailSender>;
