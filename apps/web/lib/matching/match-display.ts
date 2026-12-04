// Turns the scoring fields saved on a match into plain rows for the dashboard.
// Kept free of React so it can be unit tested.

import { CRITERIA } from "./prompts/fit-score.ts";

export type StoredMatchScoring = {
  criterion_scores: Record<string, { score: number | null; reason: string }> | null;
  evidence: { criterion: string; kind: "public" | "private" }[] | null;
  risks: { risk: string }[] | null;
  questions: string[] | null;
};

export type CriterionRow = { key: string; label: string; score: number | null; reason: string; sources: number };

/** One row per criterion, in prompt order. Empty when the match was saved before scoring existed. */
export function criterionRows(match: StoredMatchScoring): CriterionRow[] {
  const scores = match.criterion_scores;
  if (!scores) return [];
  return CRITERIA.map((c) => {
    const s = scores[c.key];
    return {
      key: c.key,
      label: c.label,
      score: typeof s?.score === "number" ? s.score : null,
      reason: s?.reason?.trim() || "No reason given.",
      sources: (match.evidence ?? []).filter((e) => e.criterion === c.key).length,
    };
  });
}

/** How many distinct facts the scores cite, split into public and private. */
export function evidenceCounts(match: StoredMatchScoring): { public: number; private: number } {
  const ev = match.evidence ?? [];
  return { public: ev.filter((e) => e.kind === "public").length, private: ev.filter((e) => e.kind === "private").length };
}

/** "8/10", or "No info" when Claude left the score empty for missing evidence. */
export function formatCriterionScore(score: number | null): string {
  return score === null ? "No info" : `${score}/10`;
}
