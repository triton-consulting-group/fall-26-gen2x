// Run with: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { CRITERIA } from "./prompts/fit-score.ts";
import { validateFitScoreResponse, type AllowedEvidence } from "./score-schema.ts";

const allowed: AllowedEvidence = {
  client: new Set(["C1", "N1"]),
  partners: new Map([
    ["p-a", new Set(["P1-1", "P1-N1"])],
    ["p-b", new Set(["P2-1"])],
  ]),
};

function partnerScore(id: string, evidence: string[]) {
  return {
    partner_id: id,
    criteria: Object.fromEntries(CRITERIA.map((c) => [c.key, { score: 7, reason: "Plain-English reason.", evidence }])),
    summary: "One sentence.",
    risks: [{ risk: "Tight timeline", evidence: [evidence[0]] }],
    questions_for_client: ["Can the start date move?"],
    missing_information: [],
  };
}
const valid = () => ({ scores: [partnerScore("p-a", ["P1-1", "C1"]), partnerScore("p-b", ["P2-1", "N1"])], recommended: ["p-a"] });

test("a valid structured reply passes, as an object or as JSON text", () => {
  assert.equal(validateFitScoreResponse(valid(), allowed).ok, true);
  assert.equal(validateFitScoreResponse(JSON.stringify(valid()), allowed).ok, true);
});

test("a null score is accepted when the reason says what is missing", () => {
  const reply = valid();
  (reply.scores[0].criteria as Record<string, unknown>).budget = { score: null, reason: "Client gave no budget.", evidence: [] };
  assert.equal(validateFitScoreResponse(reply, allowed).ok, true);
});

function rejects(mutate: (r: ReturnType<typeof valid>) => void | unknown, label: string) {
  const reply = valid();
  const replaced = mutate(reply);
  const result = validateFitScoreResponse(replaced ?? reply, allowed);
  assert.equal(result.ok, false, label);
  return result.ok ? [] : result.errors;
}

test("invalid or incomplete replies fail without throwing", () => {
  assert.equal(validateFitScoreResponse("not json at all", allowed).ok, false);
  assert.equal(validateFitScoreResponse(null, allowed).ok, false);
  assert.equal(validateFitScoreResponse({}, allowed).ok, false);
  rejects((r) => { delete (r.scores[0].criteria as Record<string, unknown>).timing; }, "missing criterion");
  rejects((r) => { r.scores[0].criteria.capability.score = 11; }, "score above 10");
  rejects((r) => { r.scores[0].criteria.capability.score = -1; }, "score below 0");
  rejects((r) => { (r.scores[0].criteria.capability as Record<string, unknown>).score = "high"; }, "string score");
  rejects((r) => { r.scores[0].criteria.capability.reason = "  "; }, "empty reason");
  rejects((r) => { (r.scores[0] as Record<string, unknown>).summary = undefined; }, "missing summary");
  rejects((r) => { (r.scores[0] as Record<string, unknown>).questions_for_client = "ask them"; }, "questions not a list");
  rejects((r) => { r.recommended = ["p-a", "p-b", "p-a"]; }, "more than two recommendations");
  rejects((r) => { r.scores = []; }, "no scores");
});

test("replies that score the wrong partners are rejected", () => {
  rejects((r) => { r.scores[0].partner_id = "p-unknown"; }, "unknown partner");
  rejects((r) => { r.scores[1].partner_id = "p-a"; }, "duplicate partner");
  rejects((r) => { r.scores.pop(); }, "candidate left out");
  rejects((r) => { r.recommended = ["p-unknown"]; }, "recommends an unscored partner");
});

test("evidence must be a fact that was supplied for that partner or the client", () => {
  const invented = rejects((r) => { r.scores[0].criteria.capability.evidence = ["P1-99"]; }, "invented id");
  const other = rejects((r) => { r.scores[0].criteria.capability.evidence = ["P2-1"]; }, "another partner's fact");
  const risk = rejects((r) => { r.scores[0].risks[0].evidence = ["N9"]; }, "invented id in a risk");
  for (const errors of [invented, other, risk]) assert.ok(errors.some((e) => e.includes("fact id that was not supplied")));
});

test("error messages never repeat the model's text", () => {
  const reply = valid();
  reply.scores[0].criteria.capability.reason = "SYNTH-SECRET quoted from a private note";
  reply.scores[0].criteria.capability.evidence = ["P1-99"];
  reply.scores[0].criteria.timing.score = 99;
  const result = validateFitScoreResponse(reply, allowed);
  assert.equal(result.ok, false);
  assert.ok(!JSON.stringify(result).includes("SYNTH-SECRET"));
});
