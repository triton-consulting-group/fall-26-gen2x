import { z } from "zod";

const person = z.object({
  name: z.string().trim().min(1, "Name is required.").max(120),
  email: z.string().trim().toLowerCase().pipe(z.email("Invalid email address.")),
  company: z.string().trim().min(1, "Company is required.").max(160),
});

/** What's needed to send one introduction email between a client and a partner. */
export const introEmailSchema = z
  .object({
    client: person,
    partner: person,
    subject: z.string().trim().min(1, "Subject is required.").max(200),
    /** Plain-text body, usually the drafted intro edited by a Gen2X admin. */
    body: z.string().trim().min(1, "Body is required.").max(10_000),
    /** introductions.id, used so the same intro is never sent twice. */
    introductionId: z.uuid().optional(),
  })
  .refine((v) => v.client.email !== v.partner.email, {
    message: "Client and partner must have different email addresses.",
    path: ["partner", "email"],
  });

export type IntroEmailInput = z.input<typeof introEmailSchema>;
