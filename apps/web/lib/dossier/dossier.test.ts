// Run with: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { toDate, trialFacts } from "./clinicaltrials.ts";
import { extractPage, findCertifications } from "./html.ts";
import { sameCompany, searchName } from "./names.ts";
import { clearanceFacts } from "./openfda.ts";
import { publicationFacts, pubmedDate } from "./pubmed.ts";
import { isStale, planRefresh, type SourceResult } from "./refresh.ts";
import type { DossierSource } from "./types.ts";
import { basicSiteFacts, normalizeWebsite, websiteFromEmail } from "./website.ts";

test("guesses a website from a work email, not from webmail or test domains", () => {
  assert.equal(websiteFromEmail("ana@helixbio.com"), "https://helixbio.com");
  assert.equal(websiteFromEmail("ana@gmail.com"), null);
  assert.equal(websiteFromEmail("ana@sample.example"), null);
  assert.equal(websiteFromEmail("ana@ucsd.edu"), null);
  assert.equal(websiteFromEmail(null), null);
});

test("cleans up admin-typed websites", () => {
  assert.equal(normalizeWebsite("www.helixbio.com/about"), "https://www.helixbio.com");
  assert.equal(normalizeWebsite("http://helixbio.com"), "http://helixbio.com");
  assert.equal(normalizeWebsite("not a site"), null);
  assert.equal(normalizeWebsite(""), null);
});

test("matches database company names on the bare name only", () => {
  assert.equal(searchName("Butterfly Network, Inc."), "Butterfly Network");
  assert.equal(searchName("Smith Bio Ltd."), "Smith Bio");
  assert.equal(searchName("Random Company"), "Random Company");
  assert.ok(sameCompany("Recursion Pharmaceuticals Inc.", "Recursion Pharmaceuticals"));
  assert.ok(!sameCompany("Recursion Pharmaceuticals Holdings", "Recursion Pharmaceuticals"));
});

const page = `<html><head><title>Acme Tox &amp; Safety</title>
<meta content="GLP toxicology for IND-enabling programs." name="description"></head>
<body><nav><a href="/about-us">About</a><a href="/services/toxicology">Toxicology</a><a href="https://other.com/services">x</a></nav>
<script>var x = "ignore me";</script><h1>Safety you can file</h1><p>Our cGMP and GLP-compliant labs are AAALAC accredited.</p>
<a href="/careers">Careers</a><a href="/services">Services</a><footer>© Acme</footer></body></html>`;

test("extracts title, description, text and detail links from a page", () => {
  const out = extractPage(page, "https://acmetox.com/");
  assert.equal(out.title, "Acme Tox & Safety");
  assert.equal(out.description, "GLP toxicology for IND-enabling programs.");
  assert.match(out.text, /Safety you can file/);
  assert.doesNotMatch(out.text, /ignore me|© Acme/);
  assert.deepEqual(out.detailLinks, ["https://acmetox.com/about-us", "https://acmetox.com/services", "https://acmetox.com/services/toxicology"]);
  assert.deepEqual(findCertifications(out.text), ["GLP", "GMP", "AAALAC"]);
});

test("falls back to the site description and mentioned credentials without Claude", () => {
  const facts = basicSiteFacts([{ url: "https://acmetox.com/", title: null, description: "GLP toxicology for IND-enabling programs.", text: "GLP labs" }]);
  assert.deepEqual(facts.map((f) => f.category), ["summary", "certification"]);
  assert.deepEqual(facts[0].data?.areas, ["preclinical"]);
  assert.equal(facts[1].fact, "GLP (mentioned on the website)");
});

test("turns sponsored trials into facts and skips other sponsors", () => {
  const study = (nctId: string, sponsor: string) => ({
    protocolSection: {
      identificationModule: { nctId, briefTitle: "A study of X-1" },
      statusModule: { overallStatus: "RECRUITING", startDateStruct: { date: "2025-06" } },
      sponsorCollaboratorsModule: { leadSponsor: { name: sponsor } },
      conditionsModule: { conditions: ["Fibrosis"] },
      designModule: { phases: ["PHASE1", "PHASE2"] },
      armsInterventionsModule: { interventions: [{ type: "DRUG", name: "X-1" }, { type: "DRUG", name: "Placebo" }] },
    },
  });
  const facts = trialFacts("Helix Bio", [study("NCT1", "Helix Bio, Inc."), study("NCT2", "Big Pharma")]);
  assert.equal(facts.length, 1);
  assert.equal(facts[0].fact, "Phase 1/Phase 2 · Fibrosis · X-1 · Recruiting — A study of X-1");
  assert.equal(facts[0].source_url, "https://clinicaltrials.gov/study/NCT1");
  assert.equal(facts[0].source_date, "2025-06-01");
  assert.deepEqual(facts[0].data?.phases, ["Phase 1", "Phase 2"]);
});

test("turns 510(k) clearances into facts", () => {
  const facts = clearanceFacts("Butterfly Network", [
    { k_number: "K252148", applicant: "Butterfly Network, Inc.", device_name: "Gestational Age Tool", decision_date: "2026-03-27", decision_description: "Substantially Equivalent", advisory_committee_description: "Radiology" },
    { k_number: "K1", applicant: "Butterfly Effect LLC" },
  ]);
  assert.equal(facts.length, 1);
  assert.equal(facts[0].fact, "510(k) K252148: Gestational Age Tool (Radiology) — Substantially Equivalent");
  assert.equal(facts[0].source_date, "2026-03-27");
});

test("reads PubMed dates and summaries", () => {
  assert.equal(pubmedDate("2026 Mar 23"), "2026-03-23");
  assert.equal(pubmedDate("2025 Nov"), "2025-11-01");
  assert.equal(pubmedDate("2024"), "2024-01-01");
  assert.equal(pubmedDate("Spring"), null);
  assert.equal(toDate("2022"), "2022-01-01");
  const facts = publicationFacts([{ uid: "123", title: "A paper.", source: "Nature", pubdate: "2026 Jan" }]);
  assert.equal(facts[0].fact, "A paper (Nature)");
  assert.equal(facts[0].source_url, "https://pubmed.ncbi.nlm.nih.gov/123/");
});

test("refresh replaces unedited facts only for sources that answered", () => {
  const existing = [
    { id: "old-site", source: "website", category: "service", fact: "old service", source_url: "https://a.com", kind: "public" as const, edited: false },
    { id: "edited-summary", source: "website", category: "summary", fact: "edited", source_url: "https://a.com", kind: "public" as const, edited: true },
    { id: "old-trial", source: "clinicaltrials", category: "trial", fact: "trial", source_url: "https://ct/1", kind: "public" as const, edited: false },
    { id: "note", source: "manual", category: "note", fact: "note", source_url: null, kind: "private" as const, edited: false },
  ];
  const results: SourceResult[] = [
    {
      source: "website",
      ok: true,
      facts: [
        { source: "website", category: "summary", fact: "new summary", source_url: "https://a.com" },
        { source: "website", category: "service", fact: "new service", source_url: "https://a.com/s" },
      ],
    },
    { source: "clinicaltrials", ok: false, error: "timeout" },
  ];
  const plan = planRefresh(existing, results);
  assert.deepEqual(plan.remove, ["old-site"]);
  assert.deepEqual(plan.insert.map((f) => f.fact), ["new service"]);
});

test("a dossier is stale when its newest public fact is past the window", () => {
  const now = new Date("2026-11-11T00:00:00Z");
  assert.equal(isStale([], 21, now), true);
  assert.equal(isStale([{ kind: "public", fetched_at: "2026-11-01T00:00:00Z" }], 21, now), false);
  assert.equal(isStale([{ kind: "public", fetched_at: "2026-10-01T00:00:00Z" }], 21, now), true);
});

test("reads areas from website summaries and active trials", async () => {
  const { dossierAreas } = await import("./areas.ts");
  assert.deepEqual(
    dossierAreas([
      { category: "summary", data: { areas: ["discovery", "made_up"] } },
      { category: "trial", data: { status: "RECRUITING" } },
      { category: "trial", data: { status: "COMPLETED" } },
    ]),
    ["discovery", "clinical"],
  );
});

test("a dossier profile lists credentials only when there's website text to check", async () => {
  const { dossierProfile } = await import("./areas.ts");
  const fact = (source: DossierSource, category: string, text: string) => ({ source, category, fact: text, data: {} });
  const site = dossierProfile([fact("website", "service", "Runs GLP rodent toxicology studies"), fact("pubmed", "publication", "A cGMP paper")]);
  assert.deepEqual(site.certifications, ["GLP"]);
  assert.doesNotMatch(site.text, /cGMP/);
  assert.equal(dossierProfile([fact("pubmed", "publication", "GLP paper")]).certifications, undefined);
  assert.deepEqual(dossierProfile([fact("manual", "note", "ISO 13485 certified")]).certifications, ["ISO 13485"]);
});

test("a Claude summary keeps only main areas as areas, and the rest as mentioned", async () => {
  const { factsFromSummary } = await import("./website.ts");
  const { dossierProfile } = await import("./areas.ts");
  const pages = [{ url: "https://lab.example", title: null, description: null, text: "We are a GLP-compliant facility." }];
  const facts = factsFromSummary(
    {
      summary: "A preclinical CRO.",
      facts: [{ category: "service", fact: "Runs rodent tox studies", source_url: "https://elsewhere.example" }],
      areas: [
        { area: "preclinical", level: "main", evidence: "General toxicology" },
        { area: "clinical", level: "mentioned", evidence: "Clinical bioanalysis" },
        { area: "preclinical", level: "mentioned", evidence: "DMPK" },
      ],
    },
    pages,
    "claude-opus-5-5",
  );
  assert.deepEqual(facts[0].data?.areas, ["preclinical"]);
  assert.deepEqual(facts[0].data?.mentioned_areas, ["clinical"]);
  assert.equal(facts[1].source_url, "https://lab.example");
  assert.equal(facts.at(-1)?.fact, "GLP (mentioned on the website)");
  const profile = dossierProfile(facts.map((f) => ({ ...f, data: f.data ?? {} })));
  assert.deepEqual([profile.areas, profile.mentionedAreas, profile.certifications], [["preclinical"], ["clinical"], ["GLP"]]);
});

test("hidden facts are kept, and a refresh doesn't add them back even when reworded", () => {
  const stored = (id: string, source: string, category: string, fact: string, source_url: string | null, hidden = true) =>
    ({ id, source, category, fact, source_url, kind: "public", edited: false, hidden });
  const existing = [
    stored("hidden-service", "website", "service", "Runs GLP rodent and non-rodent toxicology studies", "https://a.com"),
    stored("hidden-paper", "pubmed", "publication", "Old paper", "https://pubmed/1"),
    stored("plain", "website", "service", "Offers DMPK", "https://a.com", false),
  ];
  const results: SourceResult[] = [
    {
      source: "website",
      ok: true,
      facts: [
        { source: "website", category: "service", fact: "Runs GLP toxicology studies in rodent and non-rodent species", source_url: "https://a.com" },
        { source: "website", category: "service", fact: "Offers DMPK and bioanalysis", source_url: "https://a.com" },
        { source: "website", category: "service", fact: "Manufactures clinical supplies under GMP", source_url: "https://a.com" },
      ],
    },
    { source: "pubmed", ok: true, facts: [{ source: "pubmed", category: "publication", fact: "Old paper", source_url: "https://pubmed/1" }, { source: "pubmed", category: "publication", fact: "New paper", source_url: "https://pubmed/2" }] },
  ];
  const plan = planRefresh(existing, results);
  assert.deepEqual(plan.remove, ["plain"]);
  assert.deepEqual(plan.insert.map((f) => f.fact), ["Offers DMPK and bioanalysis", "Manufactures clinical supplies under GMP", "New paper"]);
});

test("hidden facts don't count toward areas or credentials", async () => {
  const { dossierProfile } = await import("./areas.ts");
  const profile = dossierProfile([
    { source: "website", category: "summary", fact: "A CRO", data: { areas: ["clinical"] }, hidden: true },
    { source: "website", category: "certification", fact: "GLP (mentioned on the website)", data: {}, hidden: true },
    { source: "website", category: "service", fact: "Runs GMP manufacturing", data: {} },
  ]);
  assert.deepEqual([profile.areas, profile.certifications], [[], ["GMP"]]);
});
