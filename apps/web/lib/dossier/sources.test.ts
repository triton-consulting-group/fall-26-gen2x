// Run with: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { dossierProfile } from "./areas.ts";
import { planRefresh, runLookups, type StoredFact } from "./refresh.ts";
import { factsFromCoverage, onSite, sourceDate } from "./site-search.ts";
import { activeFacts, activeSources, DEFAULT_SOURCES, normalizeDomain, sourceKey, sourceLabels, type SourceConfig } from "./sources.ts";

const fierce = DEFAULT_SOURCES.find((s) => s.key === "fierce_biotech")!;

test("defaults match the migration's seed rows", () => {
  const sql = readFileSync(new URL("../../../../supabase/migrations/20261201120000_dossier_sources.sql", import.meta.url), "utf8");
  for (const s of DEFAULT_SOURCES) {
    const row = `('${s.key}', '${s.name}', '${s.kind}', ${s.domain ? `'${s.domain}'` : "null"}, ${s.focus ? `'${s.focus}'` : "null"}, '${s.applies_to}', ${s.enabled}, ${s.sort_order})`;
    assert.ok(sql.includes(row), `seed row for ${s.key}`);
  }
});

test("trials and 510(k)s are off by default; the website, PubMed and the news sites are on", () => {
  const on = (type: "client" | "partner") => activeSources(DEFAULT_SOURCES, type).map((s) => s.key);
  assert.deepEqual(on("client"), ["website", "pubmed", "fierce_biotech", "biocom", "sbir", "connect_sd"]);
  assert.deepEqual(on("partner"), ["website", "pubmed", "fierce_biotech", "biocom", "connect_sd"]);
});

test("facts from sources that are off are left out; hand-added facts and private notes stay", () => {
  const facts = [
    { source: "website", kind: "public" },
    { source: "clinicaltrials", kind: "public" },
    { source: "sbir", kind: "public" },
    { source: "removed_site", kind: "public" },
    { source: "manual", kind: "public" },
    { source: "manual", kind: "private" },
  ];
  assert.deepEqual(
    activeFacts(facts, DEFAULT_SOURCES, "partner").map((f) => `${f.source}/${f.kind}`),
    ["website/public", "manual/public", "manual/private"],
  );
  assert.deepEqual(
    activeFacts(facts, DEFAULT_SOURCES, "client").map((f) => f.source),
    ["website", "sbir", "manual", "manual"],
  );
});

test("turning trials back on makes active trials count as a clinical need again", async () => {
  const { dossierAreas } = await import("./areas.ts");
  const trial = { source: "clinicaltrials", kind: "public", category: "trial", data: { status: "RECRUITING" } };
  assert.deepEqual(dossierAreas(activeFacts([trial], DEFAULT_SOURCES, "client")), []);
  const withTrials = DEFAULT_SOURCES.map((s) => (s.key === "clinicaltrials" ? { ...s, enabled: true } : s));
  assert.deepEqual(dossierAreas(activeFacts([trial], withTrials, "client")), ["clinical"]);
});

test("articles from added sites add words to compare, never areas or credentials", () => {
  const profile = dossierProfile([
    { source: "fierce_biotech", category: "article", fact: "Raised $40M to expand its GLP toxicology capacity in Ohio", data: {} },
  ]);
  assert.match(profile.text, /toxicology capacity/);
  assert.deepEqual(profile.areas, []);
  assert.equal(profile.certifications, undefined);
});

test("new source keys come from the name and never clash", () => {
  assert.equal(sourceKey("Endpoints News", []), "endpoints_news");
  assert.equal(sourceKey("Endpoints News", ["endpoints_news"]), "endpoints_news_2");
  assert.equal(sourceKey("Website", []), "website_2");
  assert.equal(sourceKey("Manual", []), "manual_2");
  assert.equal(sourceKey("!!!", []), "source");
});

test("cleans up admin-typed sites to a bare domain", () => {
  assert.equal(normalizeDomain("https://www.FierceBiotech.com/biotech"), "fiercebiotech.com");
  assert.equal(normalizeDomain("endpts.com"), "endpts.com");
  assert.equal(normalizeDomain("news.biocom.org"), "news.biocom.org");
  assert.equal(normalizeDomain("not a site"), null);
  assert.equal(normalizeDomain("localhost"), null);
  assert.equal(normalizeDomain(""), null);
});

test("labels cover every source plus hand-added facts", () => {
  const labels = sourceLabels(DEFAULT_SOURCES);
  assert.equal(labels.fierce_biotech, "Fierce Biotech");
  assert.equal(labels.manual, "Added by an admin");
});

test("site search keeps only links on that site that the search returned", () => {
  const items = [
    { title: "A", url: "https://www.fiercebiotech.com/biotech/a", date: "2025-06-10", fact: "Raised a Series B." },
    { title: "B", url: "https://evil.example/fiercebiotech.com", date: null, fact: "Off-site link." },
    { title: "C", url: "https://www.fiercebiotech.com/made-up", date: "2024", fact: "Not in the results." },
    { title: "A again", url: "https://www.fiercebiotech.com/biotech/a", date: null, fact: "Duplicate." },
  ];
  const found = new Set(["https://www.fiercebiotech.com/biotech/a", "https://evil.example/fiercebiotech.com"]);
  const facts = factsFromCoverage({ items }, fierce, found, "claude-opus-5-5");
  assert.deepEqual(facts, [
    {
      source: "fierce_biotech",
      category: "article",
      fact: "Raised a Series B.",
      source_url: "https://www.fiercebiotech.com/biotech/a",
      source_date: "2025-06-10",
      data: { title: "A", model: "claude-opus-5-5" },
    },
  ]);
});

test("reads article dates and site membership", () => {
  assert.equal(sourceDate("2024-08"), "2024-08-01");
  assert.equal(sourceDate("2024"), null);
  assert.equal(sourceDate("June 2024"), null);
  assert.equal(onSite("https://news.biocom.org/x", "biocom.org"), true);
  assert.equal(onSite("https://notbiocom.org/x", "biocom.org"), false);
});

test("a refresh clears unedited facts from sources that were turned off", () => {
  const existing: StoredFact[] = [
    { id: "1", source: "openfda", category: "device_clearance", fact: "K123", source_url: "u1", kind: "public", edited: false },
    { id: "2", source: "openfda", category: "device_clearance", fact: "K456", source_url: "u2", kind: "public", edited: true },
    { id: "3", source: "website", category: "service", fact: "Runs tox", source_url: "u3", kind: "public", edited: false },
    { id: "4", source: "manual", category: "note", fact: "Added by hand", source_url: null, kind: "public", edited: false },
  ];
  const plan = planRefresh(existing, [{ source: "website", ok: false, error: "timeout" }], new Set(["website", "pubmed"]));
  assert.deepEqual(plan.remove, ["1"]);
});

test("only sources that are on are looked up", async () => {
  const saved = process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  try {
    const sources: SourceConfig[] = [
      { ...DEFAULT_SOURCES[0] },
      { ...fierce },
      { ...DEFAULT_SOURCES.find((s) => s.key === "pubmed")!, enabled: false },
    ];
    const results = await runLookups({ id: "x", company_name: "Helix Bio", website: null }, "partner", [], sources);
    assert.deepEqual(results, [
      { source: "website", ok: false, error: "No website on file" },
      { source: "fierce_biotech", ok: false, error: "Needs the Claude API key" },
    ]);
  } finally {
    if (saved !== undefined) process.env.ANTHROPIC_API_KEY = saved;
  }
});
