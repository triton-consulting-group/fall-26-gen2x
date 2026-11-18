// Run with: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { prefilterPartners, type PrefilterPartner } from "./prefilter.ts";

const partner = (id: string, over: Partial<PrefilterPartner> = {}): PrefilterPartner => ({
  id,
  company_name: id,
  expertise: ["preclinical"],
  availability: "now",
  preferred_deal_size: "150k_500k",
  status: "approved",
  ...over,
});

const toxClient = {
  project_scope: "IND-enabling GLP toxicology package.",
  technical_requirements: null,
  budget_range: "150k_500k",
  timeline: "3_6_months",
};

const ids = (list: { partner: { id: string } }[]) => list.map((c) => c.partner.id);

test("keeps approved partners whose expertise covers the client's needs", () => {
  const result = prefilterPartners(toxClient, [partner("tox"), partner("chem", { expertise: ["discovery"] })]);
  assert.deepEqual(result.needs, ["preclinical"]);
  assert.deepEqual(ids(result.candidates), ["tox"]);
  assert.deepEqual(result.candidates[0].matchedAreas, ["preclinical"]);
  assert.deepEqual(result.excluded[0].reasons.map((r) => r.code), ["no_expertise_overlap"]);
});

test("ignores partners that aren't approved yet", () => {
  const result = prefilterPartners(toxClient, [partner("applied", { status: "pending" })]);
  assert.equal(result.candidates.length, 0);
  assert.equal(result.excluded.length, 0);
});

test("drops partners that are unavailable or can't start in time", () => {
  const result = prefilterPartners({ ...toxClient, timeline: "asap" }, [
    partner("busy", { availability: "not_now" }),
    partner("later", { availability: "1_3_months" }),
    partner("limited", { availability: "limited" }),
  ]);
  assert.deepEqual(ids(result.candidates), ["limited"]);
  assert.deepEqual(
    result.excluded.map((e) => [e.partner.id, e.reasons.map((r) => r.code)]),
    [["busy", ["not_available"]], ["later", ["cannot_start_in_time"]]],
  );
});

test("drops partners whose usual project is two or more sizes above the budget", () => {
  const result = prefilterPartners({ ...toxClient, budget_range: "50k_150k" }, [
    partner("one-up", { preferred_deal_size: "150k_500k" }),
    partner("two-up", { preferred_deal_size: "500k_1m" }),
    partner("smaller", { preferred_deal_size: "under_50k" }),
  ]);
  assert.deepEqual(ids(result.candidates).sort(), ["one-up", "smaller"]);
  assert.deepEqual(result.excluded[0].reasons.map((r) => r.code), ["deal_size_too_large"]);
});

test("skips the deal size rule when there's no budget, and says so", () => {
  const result = prefilterPartners(
    { project_scope: "Toxicology study.", technical_requirements: null, budget_range: "not_sure", timeline: null },
    [partner("any", { preferred_deal_size: "over_1m" })],
  );
  assert.deepEqual(ids(result.candidates), ["any"]);
  assert.deepEqual(result.notes, ["No budget given, so deal size wasn't used to filter."]);
});

test("picks no one when the client hasn't described the project", () => {
  const blank = { project_scope: null, technical_requirements: null, budget_range: null, timeline: null };
  const result = prefilterPartners(blank, [partner("a"), partner("b")]);
  assert.equal(result.candidates.length, 0);
  assert.deepEqual(result.excluded.map((e) => e.reasons[0].code), ["no_project_detail", "no_project_detail"]);
  assert.match(result.notes[0], /Ask for project details/);
});

test("with a description but no areas, keeps partners whose profile shares its words", () => {
  const client = { project_scope: "Liquid biopsy assay for early cancer detection.", technical_requirements: null, budget_range: null, timeline: null };
  const result = prefilterPartners(client, [
    partner("dx", { capabilities: "We validate liquid biopsy and cancer screening assays." }),
    partner("chem", { capabilities: "Small molecule synthesis." }),
  ]);
  assert.deepEqual(result.needs, []);
  assert.deepEqual(ids(result.candidates), ["dx"]);
  assert.match(result.candidates[0].signals[0], /liquid, biopsy/);
  assert.deepEqual(result.excluded[0].reasons.map((r) => r.code), ["no_shared_terms"]);
});

test("ranks partners up when their website states the expected credential, and never down when it doesn't", () => {
  const result = prefilterPartners(toxClient, [
    partner("silent-site", { dossierCertifications: [] }),
    partner("no-site"),
    partner("glp-site", { dossierCertifications: ["GLP"] }),
  ]);
  assert.deepEqual(ids(result.candidates), ["glp-site", "no-site", "silent-site"]);
  assert.deepEqual(result.candidates[0].signals, ["Website mentions GLP"]);
  assert.equal(result.candidates[1].rank, result.candidates[2].rank);
  assert.deepEqual(result.candidates[2].signals, []);
  assert.equal(result.excluded.length, 0);
});

test("words shared with the project break ties between partners covering the same needs", () => {
  const client = { ...toxClient, project_scope: "GLP toxicology for a peptide therapeutic." };
  const result = prefilterPartners(client, [
    partner("generic", { capabilities: "Rodent toxicology." }),
    partner("peptide", { capabilities: "Rodent toxicology, with deep peptide experience." }),
  ]);
  assert.deepEqual(ids(result.candidates), ["peptide", "generic"]);
});

test("passes on five partners by default", () => {
  const result = prefilterPartners(toxClient, Array.from({ length: 8 }, (_, i) => partner(`p${i}`)));
  assert.equal(result.candidates.length, 5);
  assert.equal(result.excluded.filter((e) => e.reasons[0].code === "over_limit").length, 3);
});

test("leaves out partners already matched with the client", () => {
  const result = prefilterPartners(toxClient, [partner("done"), partner("new")], { excludePartnerIds: ["done"] });
  assert.deepEqual(ids(result.candidates), ["new"]);
  assert.deepEqual(result.excluded[0].reasons.map((r) => r.code), ["already_matched"]);
});

test("ranks by needs covered, then main need, then availability, and caps the list", () => {
  const client = { ...toxClient, project_scope: "GLP toxicology and PK studies, then an IND submission." };
  const result = prefilterPartners(
    client,
    [
      partner("reg-only", { expertise: ["regulatory"] }),
      partner("both", { expertise: ["preclinical", "regulatory"] }),
      partner("tox-limited", { availability: "limited" }),
      partner("tox-now"),
    ],
    { limit: 3 },
  );
  assert.deepEqual(result.needs, ["preclinical", "regulatory"]);
  assert.deepEqual(ids(result.candidates), ["both", "tox-now", "tox-limited"]);
  assert.deepEqual(result.excluded.map((e) => [e.partner.id, e.reasons[0].code]), [["reg-only", "over_limit"]]);
});

test("counts areas from a partner's public dossier, and says which came from there", () => {
  const result = prefilterPartners(toxClient, [partner("site-says-tox", { expertise: ["cmc"], dossierAreas: ["preclinical"] })]);
  assert.deepEqual(ids(result.candidates), ["site-says-tox"]);
  assert.deepEqual(result.candidates[0].fromDossier, ["preclinical"]);
});

test("reads client needs from the dossier only when the project description has none", () => {
  const blank = { ...toxClient, project_scope: null, dossierNeeds: ["clinical" as const] };
  const result = prefilterPartners(blank, [partner("tox"), partner("cro", { expertise: ["clinical"] })]);
  assert.deepEqual(result.needs, ["clinical"]);
  assert.deepEqual(ids(result.candidates), ["cro"]);
  assert.match(result.notes[0], /public dossier/);

  const stated = prefilterPartners({ ...toxClient, dossierNeeds: ["clinical"] }, [partner("tox")]);
  assert.deepEqual(stated.needs, ["preclinical"]);
});

test("areas a website only mentions raise a partner's rank but never qualify it", () => {
  const client = { ...toxClient, project_scope: "GLP toxicology, then an IND submission." };
  const result = prefilterPartners(client, [
    partner("tox"),
    partner("tox-mentions-reg", { dossierMentionedAreas: ["regulatory"] }),
    partner("reg-mentioned-only", { expertise: ["discovery"], dossierMentionedAreas: ["regulatory", "preclinical"] }),
  ]);
  assert.deepEqual(ids(result.candidates), ["tox-mentions-reg", "tox"]);
  assert.deepEqual(result.candidates[0].signals, ["Website also mentions regulatory"]);
  assert.deepEqual(result.excluded[0].reasons.map((r) => r.code), ["no_expertise_overlap"]);
});
