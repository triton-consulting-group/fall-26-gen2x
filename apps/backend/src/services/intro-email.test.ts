import { describe, expect, it, vi } from "vitest";
import { sendIntroEmail, textToHtml } from "./intro-email.js";

const intro = {
  client: { name: "Test Client", email: "Client@Example.com", company: "Acme Bio (fake)" },
  partner: { name: "Test Partner", email: "partner@example.com", company: "Example CRO (fake)" },
  subject: "Introduction: Acme Bio <> Example CRO",
  body: "Hi both,\n\nI'd like to introduce you.\nBest,\nGen2X",
  introductionId: "3f1c2a4e-8b7d-4c1a-9e2f-5a6b7c8d9e0f",
};

describe("sendIntroEmail", () => {
  it("emails the client and partner together, once per introduction", async () => {
    const sendEmail = vi.fn().mockResolvedValue({ id: "email_1" });

    await expect(sendIntroEmail(intro, sendEmail)).resolves.toEqual({ id: "email_1" });
    expect(sendEmail).toHaveBeenCalledWith({
      to: ["client@example.com", "partner@example.com"],
      subject: intro.subject,
      text: intro.body,
      html: "<p>Hi both,</p>\n<p>I&#39;d like to introduce you.<br>Best,<br>Gen2X</p>",
      idempotencyKey: `intro-${intro.introductionId}`,
    });
  });

  it("rejects bad input without sending", async () => {
    const sendEmail = vi.fn();
    await expect(sendIntroEmail({ ...intro, body: "  " }, sendEmail)).rejects.toThrow();
    await expect(sendIntroEmail({ ...intro, partner: { ...intro.partner, email: "client@example.com" } }, sendEmail)).rejects.toThrow();
    expect(sendEmail).not.toHaveBeenCalled();
  });
});

describe("textToHtml", () => {
  it("escapes HTML so names or notes can't inject markup", () => {
    expect(textToHtml("<b>hi</b> & bye")).toBe("<p>&lt;b&gt;hi&lt;/b&gt; &amp; bye</p>");
  });
});
