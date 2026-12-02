// Pre-filter notes: for every client, which approved partners pass the hard checks and why
// the others were ruled out, using both the intake forms and the public dossiers. Writes plain
// text for an admin to read and comment on. Read-only: it never writes to the database.
//
//   npm run prefilter-notes                   use dossier facts already stored
//   npm run prefilter-notes -- --lookup       also look up companies with no stored dossier
//                                             (in memory only, nothing is saved)
//   npm run prefilter-notes > notes.txt

import { createClient } from "@supabase/supabase-js";
import { dossierAreas, dossierMentionedAreas, dossierProfile } from "../lib/dossier/areas.ts";
import { runLookups } from "../lib/dossier/refresh.ts";
import { activeFacts, loadSources } from "../lib/dossier/sources.ts";
import type { CompanyType, DossierFact, FactInput } from "../lib/dossier/types.ts";
import { websiteFromEmail } from "../lib/dossier/website.ts";
import { categorizeClient, type NeedArea } from "../lib/intake/categorize.ts";
import { isPersonalEmail } from "../lib/intake/normalize.ts";
import { prefilterPartners, SHORTLIST_SIZE } from "../lib/matching/prefilter.ts";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in apps/web/.env.local.");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });
const lookup = process.argv.includes("--lookup");

type Company = { id: string; company_name: string; email: string; website?: string | null; status: string };
type Client = Company & { project_scope: string | null; technical_requirements: string | null; budget_range: string | null; timeline: string | null };
type Partner = Company & { expertise: string | null; capabilities: string | null; availability: string | null; preferred_deal_size: string | null };
type Fact = Pick<DossierFact, "source" | "category" | "fact" | "source_url" | "data">;

async function rows<T>(table: string, columns = "*") {
  const { data, error } = await db.from(table).select(columns);
  if (error) throw new Error(`${table}: ${error.message}`);
  return data as T[];
}

const [clients, partners, matches] = await Promise.all([
  rows<Client>("clients"),
  rows<Partner>("partners"),
  rows<{ client_id: string; partner_id: string }>("matches", "client_id, partner_id"),
]);

const stored = new Map<string, Fact[]>();
// Public facts only, like the dashboard's pre-filter, and only from sources that are turned on.
const sources = await loadSources(db);
const facts = await db.from("dossier_facts").select("company_id, source, category, fact, source_url, data").eq("hidden", false).eq("kind", "public");
if (facts.error && facts.error.code !== "PGRST205") throw new Error(`dossier_facts: ${facts.error.message}`);
for (const f of (facts.data ?? []) as (Fact & { company_id: string })[]) stored.set(f.company_id, [...(stored.get(f.company_id) ?? []), f]);

const lookupErrors = new Map<string, string[]>();
async function dossierFor(company: Company, type: CompanyType): Promise<Fact[]> {
  if (stored.has(company.id) || !lookup) return activeFacts(stored.get(company.id) ?? [], sources, type);
  const website = company.website ?? websiteFromEmail(company.email);
  const results = await runLookups({ id: company.id, company_name: company.company_name, website }, type, [], sources);
  lookupErrors.set(company.id, results.flatMap((r) => (r.ok || r.error === "No website on file" ? [] : [`${r.source}: ${r.error}`])));
  return results.flatMap((r) => (r.ok ? r.facts : [])).map((f: FactInput) => ({ ...f, data: f.data ?? {} }));
}

const partnerFacts = new Map<string, Fact[]>();
for (const p of partners) partnerFacts.set(p.id, await dossierFor(p, "partner"));
const clientFacts = new Map<string, Fact[]>();
for (const c of clients) clientFacts.set(c.id, await dossierFor(c, "client"));

const list = (s: string | null) => (s ? s.split(",").map((v) => v.trim()).filter(Boolean) : []);
const out: string[] = [];
const say = (line = "") => out.push(line);

say(`Pre-filter notes, ${new Date().toISOString().slice(0, 10)}`);
say(`${clients.length} clients, ${partners.length} partners (${partners.filter((p) => p.status === "approved").length} approved). Dossiers: ${lookup ? "stored, plus live lookups" : "stored only"}.`);
say(`Rules: approved partners only; drop if not available, can't start in time, no expertise overlap, or deal size 2+ sizes over budget. Rank the rest by needs covered, credentials the website mentions (GLP/GMP/GCP), other needs the website only mentions, and words shared with the project; keep the top ${SHORTLIST_SIZE}. Website data only helps: a credential the website doesn't mention changes nothing.`);

say();
say("=".repeat(72));
say("PARTNERS");
say("=".repeat(72));
for (const p of partners) {
  const f = partnerFacts.get(p.id) ?? [];
  const stated = list(p.expertise);
  const fromSite = dossierAreas(f);
  const certs = f.filter((x) => x.category === "certification").map((x) => x.fact.replace(/ \(mentioned.*\)$/, ""));
  say();
  say(`${p.company_name} [${p.status}]`);
  say(`  Application expertise: ${stated.join(", ") || "none"}`);
  const summary = f.find((x) => x.category === "summary");
  if (summary) say(`  Website: ${summary.fact.slice(0, 220)}`);
  if (certs.length) say(`  Credentials mentioned on site: ${[...new Set(certs)].join(", ")}`);
  const extra = fromSite.filter((a) => !stated.includes(a));
  if (extra.length) say(`  Note: website's main services include ${extra.join(", ")}, which the application doesn't list. The pre-filter counts these.`);
  const mentioned = dossierMentionedAreas(f).filter((a) => !stated.includes(a));
  if (mentioned.length) say(`  Website also mentions ${mentioned.join(", ")} (not a main service, so it only helps ranking).`);
  const readSite = f.some((x) => x.source === "website");
  if (stated.includes("preclinical") && readSite && !certs.includes("GLP")) say("  Check: lists preclinical work but the website doesn't mention GLP (doesn't affect ranking).");
  if (stated.includes("cmc") && readSite && !certs.includes("GMP")) say("  Check: lists CMC/manufacturing but the website doesn't mention GMP (doesn't affect ranking).");
  if (!f.length) say(`  No public dossier${isPersonalEmail(p.email) ? " (personal email, so no website to start from)" : ""}.`);
  for (const e of lookupErrors.get(p.id) ?? []) say(`  Lookup failed: ${e}`);
}

say();
say("=".repeat(72));
say("CLIENTS");
say("=".repeat(72));
for (const c of clients) {
  const f = clientFacts.get(c.id) ?? [];
  const { needs: stated } = categorizeClient(c);
  const already = matches.filter((m) => m.client_id === c.id).map((m) => m.partner_id);
  const result = prefilterPartners(
    { ...c, dossierNeeds: dossierAreas(f) as NeedArea[] },
    partners.map((p) => {
      const profile = dossierProfile(partnerFacts.get(p.id) ?? []);
      return { ...p, expertise: list(p.expertise), dossierAreas: profile.areas, dossierMentionedAreas: profile.mentionedAreas, dossierCertifications: profile.certifications, dossierText: profile.text };
    }),
    { excludePartnerIds: already },
  );

  say();
  say(`${c.company_name} [${c.status}]`);
  say(`  Needs from intake: ${stated.join(", ") || "none found"}${result.needs.join() !== stated.join() ? ` · used: ${result.needs.join(", ")}` : ""}`);
  const trials = f.filter((x) => x.category === "trial");
  const active = trials.filter((x) => ["RECRUITING", "NOT_YET_RECRUITING", "ACTIVE_NOT_RECRUITING", "ENROLLING_BY_INVITATION"].includes(String(x.data?.status)));
  if (trials.length) {
    const phases = [...new Set(active.flatMap((x) => (x.data?.phases as string[]) ?? []))];
    say(`  ClinicalTrials.gov: ${trials.length} trials as lead sponsor, ${active.length} active${phases.length ? ` (${phases.join(", ")})` : ""}`);
  }
  const clearances = f.filter((x) => x.category === "device_clearance");
  if (clearances.length) say(`  FDA 510(k): ${clearances.length} clearances, latest ${clearances[0].fact.split(":")[0].replace("510(k) ", "")}`);
  const summary = f.find((x) => x.category === "summary");
  if (summary) say(`  Website: ${summary.fact.slice(0, 220)}`);
  if (!f.length) say(`  No public dossier${isPersonalEmail(c.email) ? " (personal email, so no website to start from)" : ""}.`);
  for (const e of lookupErrors.get(c.id) ?? []) say(`  Lookup failed: ${e}`);
  for (const n of result.notes) say(`  Note: ${n}`);

  say(`  Passes pre-filter (${result.candidates.length}):`);
  for (const cand of result.candidates) {
    say(`    + ${cand.partner.company_name} — covers ${cand.matchedAreas.join(", ") || "(no needs to compare)"}${cand.fromDossier.length ? ` (${cand.fromDossier.join(", ")} from website)` : ""}`);
    if (cand.signals.length) say(`        ${cand.signals.join("; ")}`);
  }
  // "No project detail" applies to every partner and the note already says so.
  const ruledOut = result.excluded.filter((e) => !e.reasons.some((r) => r.code === "already_matched" || r.code === "no_project_detail"));
  if (ruledOut.length) say(`  Ruled out (${ruledOut.length}):`);
  for (const e of ruledOut) say(`    - ${e.partner.company_name}: ${e.reasons.map((r) => r.label).join("; ")}`);
  const matched = result.excluded.filter((e) => e.reasons.some((r) => r.code === "already_matched")).length;
  if (matched) say(`  Already matched: ${matched}`);
}

console.log(out.join("\n"));
