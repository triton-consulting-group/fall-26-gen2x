// Zod validation for Claude's reply to the fit-score prompt (prompts/fit-score.ts).
// The reply shape is defined by that prompt and its types; this file only enforces it. It keeps
// the prompt's conventions: criterion scores are 0-10 or null (never guessed), the overall 0-100
// score is computed in code by overallScore(), and evidence is a list of fact ids.
//
// Beyond the shape, a reply is rejected when it scores a partner we didn't send, skips or repeats
// one, or cites a fact id that wasn't in that partner's prompt. Nothing here invents or repairs
// evidence. Error text lists field paths only, never the model's text, which can quote private notes.

import { z } from "zod";
import { CRITERIA, type CriterionKey } from "./prompts/fit-score.ts";

const text = z.string().trim().min(1);
const factIds = z.array(z.string().trim().min(1)).max(20);

export const criterionScoreSchema = z.object({
  score: z.number().min(0).max(10).nullable(),
  reason: text.max(1000),
  evidence: factIds,
});

const criteriaShape = Object.fromEntries(CRITERIA.map((c) => [c.key, criterionScoreSchema])) as Record<CriterionKey, typeof criterionScoreSchema>;

export const partnerScoreSchema = z.object({
  partner_id: text,
  criteria: z.object(criteriaShape),
  summary: text.max(1000),
  risks: z.array(z.object({ risk: text.max(1000), evidence: factIds })).max(20),
  questions_for_client: z.array(text.max(500)).max(20),
  missing_information: z.array(text.max(500)).max(20),
});

export const fitScoreResultSchema = z.object({
  scores: z.array(partnerScoreSchema).min(1),
  recommended: z.array(z.string()).max(2),
});

export type ValidatedPartnerScore = z.infer<typeof partnerScoreSchema>;
export type ValidatedFitScore = z.infer<typeof fitScoreResultSchema>;

/** The fact ids each partner's score may cite: the client's, plus that partner's own. */
export type AllowedEvidence = {
  client: ReadonlySet<string>;
  partners: ReadonlyMap<string, ReadonlySet<string>>;
};

export type ScoreValidation = { ok: true; data: ValidatedFitScore } | { ok: false; errors: string[] };

function allEvidence(p: ValidatedPartnerScore): string[] {
  return [...CRITERIA.flatMap((c) => p.criteria[c.key].evidence), ...p.risks.flatMap((r) => r.evidence)];
}

/** Parse and check a raw reply. Never throws; a bad reply returns `ok: false`. */
export function validateFitScoreResponse(raw: unknown, allowed: AllowedEvidence): ScoreValidation {
  let value = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw.trim());
    } catch {
      return { ok: false, errors: ["Reply is not valid JSON"] };
    }
  }

  const parsed = fitScoreResultSchema.safeParse(value);
  if (!parsed.success) {
    const errors = parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.code}`);
    return { ok: false, errors: [...new Set(errors)] };
  }

  const errors: string[] = [];
  const { scores, recommended } = parsed.data;
  const seen = new Set<string>();
  for (const [i, p] of scores.entries()) {
    const own = allowed.partners.get(p.partner_id);
    if (!own) {
      errors.push(`scores.${i}.partner_id: not a candidate`);
      continue;
    }
    if (seen.has(p.partner_id)) errors.push(`scores.${i}.partner_id: duplicate`);
    seen.add(p.partner_id);
    for (const id of allEvidence(p)) {
      if (!allowed.client.has(id) && !own.has(id)) errors.push(`scores.${i}: cites a fact id that was not supplied`);
    }
  }
  for (const id of allowed.partners.keys()) if (!seen.has(id)) errors.push("scores: a candidate was not scored");
  for (const id of recommended) if (!seen.has(id)) errors.push("recommended: not a scored candidate");

  return errors.length ? { ok: false, errors: [...new Set(errors)] } : { ok: true, data: parsed.data };
}
