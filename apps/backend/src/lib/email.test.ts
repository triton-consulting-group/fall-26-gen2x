import { describe, expect, it, vi } from "vitest";
import { createEmailSender, emailConfigFromEnv, EmailError, type EmailTransport } from "./email.js";

const fakeTransport = (result: unknown) => {
  const send = vi.fn().mockResolvedValue(result);
  return { send, transport: { emails: { send } } as unknown as EmailTransport };
};

describe("emailConfigFromEnv", () => {
  it("reads the key, sender and optional reply-to", () => {
    expect(emailConfigFromEnv({ RESEND_API_KEY: "re_test", EMAIL_FROM: "Gen2X <intros@example.com>", EMAIL_REPLY_TO: "team@example.com" })).toEqual({
      apiKey: "re_test",
      from: "Gen2X <intros@example.com>",
      replyTo: "team@example.com",
    });
  });

  it("throws when the API key or sender is missing", () => {
    expect(() => emailConfigFromEnv({ EMAIL_FROM: "a@example.com" })).toThrow(EmailError);
    expect(() => emailConfigFromEnv({ RESEND_API_KEY: "re_test" })).toThrow(EmailError);
  });
});

describe("createEmailSender", () => {
  const config = { apiKey: "re_test", from: "Gen2X <intros@example.com>", replyTo: "team@example.com" };

  it("sends from the configured address and returns the Resend id", async () => {
    const { send, transport } = fakeTransport({ data: { id: "email_123" }, error: null });
    const sendEmail = createEmailSender(config, transport);

    await expect(sendEmail({ to: ["a@example.com"], subject: "Hi", text: "Hello", idempotencyKey: "k1" })).resolves.toEqual({ id: "email_123" });
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ from: config.from, to: ["a@example.com"], replyTo: "team@example.com", subject: "Hi", text: "Hello" }),
      { idempotencyKey: "k1" },
    );
  });

  it("throws EmailError when Resend returns an error", async () => {
    const { transport } = fakeTransport({ data: null, error: { message: "Domain not verified", statusCode: 403, name: "validation_error" } });
    const sendEmail = createEmailSender(config, transport);

    await expect(sendEmail({ to: ["a@example.com"], subject: "Hi", text: "Hello" })).rejects.toMatchObject({
      name: "EmailError",
      statusCode: 403,
    });
  });
});
