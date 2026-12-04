import assert from "node:assert/strict";
import test from "node:test";
import { criterionRows, evidenceCounts, formatCriterionScore } from "./match-display.ts";

const scored = {
  criterion_scores: {
    capability: { score: 9, reason: "Runs GLP tox studies." },
    stage_fit: { score: null, reason: "" },
    budget: { score: 7, reason: "Within range." },
    timing: { score: 6, reason: "Booked until Q2." },
    track_record: { score: 8, reason: "Two past Gen2X deals." },
  },
  evidence: [
    { criterion: "capability", kind: "public" as const },
    { criterion: "capability", kind: "private" as const },
    { criterion: "risk", kind: "public" as const },
  ],
  risks: [{ risk: "Booked until Q2" }],
  questions: ["Is a Q2 start OK?"],
};

test("criterion rows follow prompt order, with labels, fallback reasons and per-criterion source counts", () => {
  const rows = criterionRows(scored);
  assert.deepEqual(rows.map((r) => r.key), ["capability", "stage_fit", "budget", "timing", "track_record"]);
  assert.equal(rows[0].sources, 2);
  assert.equal(rows[1].score, null);
  assert.equal(rows[1].reason, "No reason given.");
  assert.ok(rows.every((r) => r.label.length > 0));
});

test("matches saved before scoring existed have no rows", () => {
  assert.deepEqual(criterionRows({ criterion_scores: null, evidence: null, risks: null, questions: null }), []);
});

test("evidence counts split public and private", () => {
  assert.deepEqual(evidenceCounts(scored), { public: 2, private: 1 });
  assert.deepEqual(evidenceCounts({ criterion_scores: null, evidence: null, risks: null, questions: null }), { public: 0, private: 0 });
});

test("missing scores read as 'No info', not zero", () => {
  assert.equal(formatCriterionScore(null), "No info");
  assert.equal(formatCriterionScore(0), "0/10");
  assert.equal(formatCriterionScore(8), "8/10");
});
