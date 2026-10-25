import { z } from "zod";
import { EXPERTISE_OPTIONS } from "./partner-application";
import { email, requiredPick, requiredText } from "./shared";

export { EXPERTISE_OPTIONS };

/**
 * Intro partner form (/join-our-network): first contact only.
 * The detailed partner form is the partner application at /partner-with-us.
 * Keys match the columns of the Supabase `partners` table. Expertise is stored as a list,
 * the same way the partner application stores it.
 */
export const partnerIntroSchema = z.object({
  company_name: requiredText("Company", 160),
  contact_name: requiredText("Name", 120),
  email: email(),
  expertise: requiredPick("Please choose your main area of expertise.", EXPERTISE_OPTIONS).transform((v) => [v]),
});
