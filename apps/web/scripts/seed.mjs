// Sample data for demos and local development. All people are made up, and so are all
// companies except the "public dossier demo" rows below.
//
//   npm run seed            replace the sample rows (real rows are never touched)
//   npm run seed -- --clear remove the sample rows only
//
// Every sample row uses a fixed id starting with 00000000-5eed-, so re-running is safe.
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local.

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in apps/web/.env.local.");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });

const id = (n) => `00000000-5eed-4000-8000-${String(n).padStart(12, "0")}`;
const daysAgo = (d) => new Date(Date.now() - d * 24 * 60 * 60 * 1000).toISOString();

// ids: clients 1xx, partners 2xx, match runs 3xx, matches 4xx, introductions 5xx
const clients = [
  { id: id(101), company_name: "Pinecrest Biologics", contact_name: "Dana Ruiz", email: "dana@pinecrest.example", industry: "biotech", status: "new", created_at: daysAgo(1) },
  { id: id(102), company_name: "Halcyon Diagnostics", contact_name: "Sam Okafor", email: "sam.okafor.halcyon.demo@gmail.com", industry: "diagnostics", status: "new", created_at: daysAgo(3) },
  { id: id(103), company_name: "Marlowe Pharma", contact_name: "Priya Nair", email: "priya@marlowe.example", industry: "pharma", status: "details_requested", created_at: daysAgo(12) },
  {
    id: id(104), company_name: "Aurora Therapeutics", contact_name: "Jordan Lee", email: "jordan@aurora.example", industry: "biotech", status: "matching", created_at: daysAgo(18),
    project_scope: "Phage display campaign to find binders against a novel oncology target, then hit-to-lead support.",
    budget_range: "150k_500k", timeline: "1_3_months", technical_requirements: "Fully human libraries preferred. Need SPR data on top 20 hits.",
  },
  {
    id: id(105), company_name: "Kestrel Oncology", contact_name: "Morgan Patel", email: "morgan@kestrel.example", industry: "biotech", status: "matching", created_at: daysAgo(21),
    project_scope: "Medicinal chemistry support to optimize a small-molecule kinase inhibitor series for oral bioavailability.",
    budget_range: "500k_1m", timeline: "3_6_months", technical_requirements: "FTE-based team of 4–6 chemists, US or EU.",
  },
  {
    id: id(106), company_name: "Bayline Bio", contact_name: "Chris Alvarez", email: "chris@bayline.example", industry: "pharma", status: "details_received", created_at: daysAgo(9),
    project_scope: "IND-enabling GLP toxicology package for a peptide therapeutic.",
    budget_range: "over_1m", timeline: "6_plus_months", technical_requirements: "GLP rodent and non-rodent studies, 28-day repeat dose.",
  },
  {
    id: id(107), company_name: "Solace Rx", contact_name: "Taylor Brooks", email: "taylor@solacerx.example", industry: "pharma", status: "matched", created_at: daysAgo(40),
    project_scope: "Regulatory strategy for a 505(b)(2) reformulation, including pre-IND meeting prep.",
    budget_range: "50k_150k", timeline: "asap",
  },
  {
    id: id(108), company_name: "Torrey Genomics", contact_name: "Avery Kim", email: "avery@torrey.example", industry: "diagnostics", status: "closed", created_at: daysAgo(60),
    project_scope: "Clinical validation study for a liquid biopsy assay at two San Diego sites.",
    budget_range: "150k_500k", timeline: "1_3_months",
  },
  // The same lead as Marlowe Pharma (103), sent again through the project-details form.
  // Intake processing flags it as a possible duplicate (same email).
  {
    id: id(109), company_name: "Marlowe Pharma, Inc.", contact_name: "Priya Nair", email: "priya@marlowe.example", industry: "pharma", status: "details_received", created_at: daysAgo(4),
    project_scope: "Pre-IND package for an oral small molecule: CMC summary, formulation work and the pre-IND meeting request.",
    budget_range: "50k_150k", timeline: "1_3_months",
  },
  // Public dossier demo: real public companies, so "Refresh public data" finds real website,
  // ClinicalTrials.gov, FDA 510(k) and PubMed records. Only their names and websites are real.
  // The contacts and intake answers are made up; these companies never submitted a form.
  {
    id: id(110), company_name: "Recursion Pharmaceuticals", contact_name: "Demo Contact", email: "demo@recursion.example", website: "https://www.recursion.com", industry: "biotech", status: "details_received", created_at: daysAgo(5),
    project_scope: "IND-enabling GLP toxicology and PK studies for a new small-molecule oncology candidate.",
    budget_range: "500k_1m", timeline: "3_6_months",
  },
  {
    id: id(111), company_name: "Butterfly Network", contact_name: "Demo Contact", email: "demo@butterfly.example", website: "https://www.butterflynetwork.com", industry: "medical_device", status: "details_received", created_at: daysAgo(6),
    project_scope: "Regulatory strategy and a 510(k) submission for a new AI feature on a handheld ultrasound.",
    budget_range: "50k_150k", timeline: "1_3_months",
  },
  // Intro form only, no project description: the pre-filter reads its needs from the dossier.
  { id: id(112), company_name: "Arcturus Therapeutics", contact_name: "Demo Contact", email: "demo@arcturus.example", website: "https://arcturusrx.com", industry: "biotech", status: "new", created_at: daysAgo(2) },
];

const partners = [
  { id: id(201), company_name: "Helix Phage Labs", contact_name: "Riley Chen", email: "riley@helixphage.example", expertise: "discovery", capabilities: "Phage and yeast display, fully human scFv and VHH libraries, SPR and BLI characterization.", availability: "now", preferred_deal_size: "150k_500k", geographic_focus: "san_diego", status: "approved", created_at: daysAgo(90) },
  { id: id(202), company_name: "Alpine MedChem", contact_name: "Jamie Fischer", email: "jamie@alpinemedchem.example", expertise: "discovery,preclinical", capabilities: "FTE medicinal chemistry teams, kinase and GPCR programs, in-house DMPK.", availability: "1_3_months", preferred_deal_size: "500k_1m", geographic_focus: "europe", status: "approved", created_at: daysAgo(85) },
  { id: id(203), company_name: "Meridian ADME", contact_name: "Casey Wright", email: "casey@meridianadme.example", expertise: "preclinical", capabilities: "In vitro ADME, rodent PK, bioanalysis (LC-MS/MS).", availability: "now", preferred_deal_size: "50k_150k", geographic_focus: "us", status: "approved", created_at: daysAgo(80) },
  { id: id(204), company_name: "Northstar Regulatory", contact_name: "Drew Morales", email: "drew@northstarreg.example", expertise: "regulatory,quality", capabilities: "Former FDA reviewers. Pre-IND, IND and 505(b)(2) strategy and submissions.", availability: "limited", preferred_deal_size: "50k_150k", geographic_focus: "north_america", status: "approved", created_at: daysAgo(70) },
  { id: id(205), company_name: "Coastal Clinical Partners", contact_name: "Quinn Harper", email: "quinn@coastalclinical.example", expertise: "clinical", capabilities: "Phase I–II site network across Southern California; diagnostics validation studies.", availability: "now", preferred_deal_size: "150k_500k", geographic_focus: "california", status: "approved", created_at: daysAgo(65) },
  { id: id(206), company_name: "Cedar Tox Labs", contact_name: "Skyler Grant", email: "skyler@cedartox.example", expertise: "preclinical,quality", capabilities: "GLP toxicology, rodent and non-rodent, 28- and 90-day repeat dose.", availability: "1_3_months", preferred_deal_size: "over_1m", geographic_focus: "us", status: "pending", created_at: daysAgo(2) },
  { id: id(207), company_name: "Lumen Assays", contact_name: "Rowan Diaz", email: "rowan@lumenassays.example", expertise: "discovery,cmc", capabilities: "Cell-based assay development and validation; potency assays for biologics release.", availability: "now", preferred_deal_size: "50k_150k", geographic_focus: "san_diego", status: "reviewing", created_at: daysAgo(6) },
  // A second application from Helix Phage Labs (201): flagged as a possible duplicate (same company name).
  // Public dossier demo (see the note above the demo clients). Inotiv only ticks discovery on its
  // made-up application; its website adds preclinical, which the pre-filter picks up.
  { id: id(209), company_name: "Medpace", contact_name: "Demo Contact", email: "demo@medpace.example", website: "https://www.medpace.com", expertise: "clinical,regulatory", capabilities: "Full-service clinical CRO for Phase I–IV trials.", availability: "now", preferred_deal_size: "over_1m", geographic_focus: "global", status: "approved", created_at: daysAgo(45) },
  { id: id(210), company_name: "Inotiv", contact_name: "Demo Contact", email: "demo@inotiv.example", website: "https://www.inotiv.com", expertise: "discovery", capabilities: "Drug discovery and development services.", availability: "now", preferred_deal_size: "500k_1m", geographic_focus: "us", status: "approved", created_at: daysAgo(44) },
  { id: id(211), company_name: "Frontage Laboratories", contact_name: "Demo Contact", email: "demo@frontage.example", website: "https://www.frontagelab.com", expertise: "preclinical,cmc", capabilities: "Bioanalysis, DMPK, safety assessment and CMC services.", availability: "limited", preferred_deal_size: "150k_500k", geographic_focus: "global", status: "approved", created_at: daysAgo(43) },
  { id: id(208), company_name: "Helix Phage Labs LLC", contact_name: "Morgan Ellis", email: "bd@helixphage.example", expertise: "discovery", capabilities: "Phage display discovery campaigns.", availability: "now", preferred_deal_size: "50k_150k", geographic_focus: "san_diego", status: "pending", created_at: daysAgo(1) },
];

const matchRuns = [
  { id: id(301), client_id: id(104), model: "claude-sonnet-5-5", prompt_version: "match-v0.1", extra_context: null, created_at: daysAgo(2) },
  { id: id(302), client_id: id(105), model: "claude-sonnet-5-5", prompt_version: "match-v0.1", extra_context: "Prefers an EU team for cost.", created_at: daysAgo(3) },
  { id: id(303), client_id: id(107), model: "claude-sonnet-5-5", prompt_version: "match-v0.1", extra_context: null, created_at: daysAgo(35) },
  { id: id(304), client_id: id(108), model: "claude-sonnet-5-5", prompt_version: "match-v0.1", extra_context: null, created_at: daysAgo(55) },
];

const matches = [
  { id: id(401), client_id: id(104), partner_id: id(201), run_id: id(301), fit_score: 92, status: "suggested", created_at: daysAgo(2), match_rationale: "Helix runs fully human phage display libraries and does SPR in-house, which covers both the discovery campaign and the requested hit characterization. San Diego based." },
  { id: id(402), client_id: id(105), partner_id: id(202), run_id: id(302), fit_score: 88, status: "suggested", created_at: daysAgo(3), match_rationale: "Alpine provides FTE medicinal chemistry teams with kinase experience and in-house DMPK, and is EU based as the client prefers." },
  { id: id(403), client_id: id(105), partner_id: id(203), run_id: id(302), fit_score: 61, status: "suggested", created_at: daysAgo(3), match_rationale: "Covers the oral bioavailability (ADME/PK) part of the need but not the chemistry itself. Lower confidence: specialty overlap is partial." },
  { id: id(404), client_id: id(107), partner_id: id(204), run_id: id(303), fit_score: 95, status: "approved", created_at: daysAgo(35), match_rationale: "Northstar specializes in 505(b)(2) strategy and pre-IND meetings, with former FDA reviewers on staff." },
  { id: id(405), client_id: id(108), partner_id: id(205), run_id: id(304), fit_score: 90, status: "approved", created_at: daysAgo(55), match_rationale: "Coastal runs diagnostics validation studies across Southern California sites." },
  { id: id(406), client_id: id(108), partner_id: id(203), run_id: id(304), fit_score: 34, status: "rejected", created_at: daysAgo(55), match_rationale: "ADME capabilities are not relevant to a diagnostics validation study." },
];

const introductions = [
  { id: id(501), match_id: id(404), sent_at: daysAgo(16), outcome: "in_progress", deal_value: null, referral_fee: null, created_at: daysAgo(17), final_email: "Hi Taylor and Drew,\n\nIntroducing you two: Solace Rx is preparing a 505(b)(2) reformulation and Northstar Regulatory specializes in exactly that pathway…" },
  { id: id(502), match_id: id(405), sent_at: daysAgo(50), outcome: "won", deal_value: 240000, referral_fee: 12000, created_at: daysAgo(51), final_email: "Hi Avery and Quinn,\n\nTorrey Genomics is planning a clinical validation study in San Diego, and Coastal Clinical Partners runs exactly these studies…" },
];

// Gen2X ratings for some approved partners (migration 20261204120000_partner_rating).
// Applied after the insert, so seeding still works on a database without the column yet.
const ratings = [
  { id: id(201), rating: 5, rating_note: "Fast turnaround and clear data packages on past discovery intros." },
  { id: id(204), rating: 4, rating_note: "Strong regulatory work; limited capacity, book early." },
  { id: id(205), rating: 5, rating_note: "Closed the Torrey Genomics deal; clients liked working with them." },
  { id: id(203), rating: 3, rating_note: "Good science, slow to reply on the last intro." },
];

const tables = [
  ["introductions", introductions],
  ["matches", matches],
  ["match_runs", matchRuns],
  ["partners", partners],
  ["clients", clients],
];

async function clear() {
  // Dossier facts point at companies without a foreign key, so remove them by company id.
  const companyIds = [...clients, ...partners].map((r) => r.id);
  const facts = await db.from("dossier_facts").delete().in("company_id", companyIds);
  if (facts.error && facts.error.code !== "PGRST205") throw new Error(`clearing dossier_facts: ${facts.error.message}`);
  // Children first, because of the foreign keys.
  for (const [table, rows] of tables) {
    const { error } = await db.from(table).delete().in("id", rows.map((r) => r.id));
    if (error) throw new Error(`clearing ${table}: ${error.message}`);
  }
}

async function insert() {
  for (const [table, rows] of [...tables].reverse()) {
    const { error } = await db.from(table).insert(rows);
    if (error) throw new Error(`inserting into ${table}: ${error.message}`);
    console.log(`  ${table}: ${rows.length} rows`);
  }
  for (const { id: partnerId, ...rating } of ratings) {
    const { error } = await db.from("partners").update(rating).eq("id", partnerId);
    if (error) {
      console.log(`  partner ratings skipped (${error.message}). Apply the partner_rating migration to add them.`);
      return;
    }
  }
  console.log(`  partner ratings: ${ratings.length}`);
}

try {
  await clear();
  if (process.argv.includes("--clear")) {
    console.log("Removed the sample rows.");
  } else {
    console.log("Inserting sample rows:");
    await insert();
    console.log("Done. Open /admin to see them.");
  }
} catch (err) {
  console.error(err.message ?? err);
  process.exit(1);
}
