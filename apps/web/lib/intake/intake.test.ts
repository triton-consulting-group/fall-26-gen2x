// Run with: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { categorizeClient } from "./categorize.ts";
import { findDuplicates } from "./duplicates.ts";
import { cleanLongText, cleanName, companyKey, expertiseText, isPersonalEmail, normalizeRecord } from "./normalize.ts";

test("cleanName collapses whitespace", () => {
  assert.equal(cleanName("  Acme \t  Bio\n"), "Acme Bio");
});

test("cleanLongText keeps paragraphs but drops extra blank lines", () => {
  assert.equal(cleanLongText("  First line   \n\n\n\nSecond   line  "), "First line\n\nSecond line");
});

test("companyKey ignores case, punctuation and legal suffixes", () => {
  assert.equal(companyKey("Marlowe Pharma, Inc."), "marlowepharma");
  assert.equal(companyKey("marlowe pharma"), "marlowepharma");
  assert.equal(companyKey("The Helix Phage Labs LLC"), "helixphagelabs");
  assert.equal(companyKey("Smith & Co"), "smith");
  assert.equal(companyKey("Inc"), "inc");
});

test("isPersonalEmail spots webmail", () => {
  assert.equal(isPersonalEmail("someone@Gmail.com"), true);
  assert.equal(isPersonalEmail("dana@pinecrest.example"), false);
});

test("expertiseText stores a unique comma-separated list", () => {
  assert.equal(expertiseText(["discovery", "cmc", "discovery"]), "discovery,cmc");
  assert.equal(expertiseText("discovery, cmc"), "discovery,cmc");
  assert.equal(expertiseText([]), null);
});

test("normalizeRecord cleans only the fields it knows", () => {
  assert.deepEqual(
    normalizeRecord({ company_name: " Acme  Bio ", email: " Dana@Acme.EXAMPLE ", expertise: ["cmc"], status: "new" }),
    { company_name: "Acme Bio", email: "dana@acme.example", expertise: "cmc", status: "new" },
  );
  assert.deepEqual(normalizeRecord({ project_scope: "   " }), { project_scope: null });
});

test("categorizeClient finds the areas a project needs", () => {
  const { needs } = categorizeClient({
    project_scope: "IND-enabling GLP toxicology package for a peptide therapeutic.",
    technical_requirements: "GLP rodent and non-rodent studies, 28-day repeat dose.",
  });
  assert.deepEqual(needs, ["preclinical"]);
});

test("categorizeClient does not read IND-enabling as an IND filing", () => {
  assert.deepEqual(categorizeClient({ project_scope: "IND-enabling studies" }).needs, ["preclinical"]);
  assert.deepEqual(categorizeClient({ project_scope: "Pre-IND meeting and IND submission" }).needs, ["regulatory"]);
});

test("categorizeClient handles several areas and odd terms", () => {
  const { needs, evidence } = categorizeClient({
    project_scope: "Regulatory strategy for a 505(b)(2) reformulation, including pre-IND meeting prep.",
  });
  assert.deepEqual(needs, ["regulatory", "cmc"]);
  assert.deepEqual(evidence.regulatory, ["regulatory", "505(b)(2)", "pre-ind"]);
});

test("categorizeClient returns nothing for an empty project", () => {
  assert.deepEqual(categorizeClient({ project_scope: null }), { needs: [], evidence: {} });
});

test("findDuplicates links rows by email, company and domain", () => {
  const rows = [
    { id: "a", company_name: "Marlowe Pharma", email: "priya@marlowe.example", created_at: "2026-10-01T00:00:00Z" },
    { id: "b", company_name: "Marlowe Pharma, Inc.", email: "Priya@marlowe.example", created_at: "2026-10-05T00:00:00Z" },
    { id: "c", company_name: "Marlowe Biotech", email: "sam@marlowe.example", created_at: "2026-10-06T00:00:00Z" },
    { id: "d", company_name: "Other Co", email: "x@gmail.com", created_at: "2026-10-07T00:00:00Z" },
    { id: "e", company_name: "Another Co", email: "y@gmail.com", created_at: "2026-10-08T00:00:00Z" },
  ];
  const hints = findDuplicates(rows);
  assert.deepEqual(hints.get("b"), [
    { id: "a", company_name: "Marlowe Pharma", reason: "same_email", earlier: true },
    { id: "c", company_name: "Marlowe Biotech", reason: "same_domain", earlier: false },
  ]);
  assert.deepEqual(hints.get("c")?.map((h) => [h.id, h.reason]), [["a", "same_domain"], ["b", "same_domain"]]);
  // Two different people on gmail.com are not duplicates.
  assert.equal(hints.has("d"), false);
  assert.equal(hints.has("e"), false);
});
