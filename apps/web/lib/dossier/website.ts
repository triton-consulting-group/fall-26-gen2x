// Company website → dossier facts. Reads the home page plus a few "about" / "services" pages,
// then asks Claude for a short summary, a list of facts tied to the page each came from, and the
// development areas the company works in, split into main offerings and passing mentions.
// Without an ANTHROPIC_API_KEY it falls back to the page's own description and any quality
// credentials it mentions.

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { categorizeClient, type NeedArea } from "../intake/categorize.ts";
import { emailDomain, isPersonalEmail } from "../intake/normalize.ts";
import { fetchPublic } from "./fetch.ts";
import { extractPage, findCertifications } from "./html.ts";
import type { CompanyType, FactInput } from "./types.ts";

export const SUMMARY_MODEL = "claude-opus-5-5";

const MAX_DETAIL_PAGES = 3;

/** Guess a company's website from a work email. Webmail addresses give nothing. */
export function websiteFromEmail(email: string | null | undefined) {
  if (!email || isPersonalEmail(email)) return null;
  const domain = emailDomain(email);
  // Reserved test domains (.example, .test, …) never resolve.
  if (!domain.includes(".") || /\.(example|test|invalid|localhost)$/.test(domain)) return null;
  // A university or government address is the institution's site, not the company's.
  if (/\.(edu|gov|mil)$|\.(ac|edu|gov)\.[a-z]{2}$/.test(domain)) return null;
  return `https://${domain}`;
}

/** Clean up an admin-typed website: add https://, drop paths, reject anything that isn't a site. */
export function normalizeWebsite(value: string | null | undefined) {
  const raw = value?.trim();
  if (!raw) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (!/^https?:$/.test(url.protocol) || !url.hostname.includes(".")) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export type Page = { url: string; title: string | null; description: string | null; text: string };

async function readPage(url: string, maxText: number): Promise<Page & { detailLinks: string[] }> {
  const page = await fetchPublic(url, "text/html");
  if (page.status >= 400) throw new Error(`${url} returned ${page.status}`);
  if (!/html/i.test(page.contentType)) throw new Error(`${url} is not a web page`);
  return { url: page.url, ...extractPage(page.body, page.url, maxText) };
}

/** The home page and up to three pages about the company or its services. */
export async function readCompanySite(website: string): Promise<Page[]> {
  const home = await readPage(website, 8_000);
  const details = await Promise.allSettled(home.detailLinks.slice(0, MAX_DETAIL_PAGES).map((url) => readPage(url, 6_000)));
  return [home, ...details.flatMap((d) => (d.status === "fulfilled" ? [d.value] : []))];
}

const AREAS = ["discovery", "preclinical", "cmc", "clinical", "regulatory", "quality", "business_development", "commercial"] as const satisfies readonly NeedArea[];

const SiteFacts = z.object({
  summary: z.string().describe("Two or three plain sentences on what the company does, based only on the pages."),
  facts: z
    .array(
      z.object({
        category: z.enum(["service", "therapeutic_area", "modality", "certification", "stage", "location", "other"]),
        fact: z.string().describe("One short, specific statement taken from the pages."),
        source_url: z.string().describe("The URL of the page that states this fact, copied exactly from the list."),
      }),
    )
    .describe("Up to 12 of the most useful facts for matching."),
  areas: z
    .array(
      z.object({
        area: z.enum(AREAS),
        evidence: z.string().describe("A short quote or paraphrase from the pages that shows this area."),
        level: z
          .enum(["main", "mentioned"])
          .describe("main: a dedicated service line, page or headline offering. mentioned: the pages touch on it, or it only supports another area."),
      }),
    )
    .describe("Every development area the pages show, each with its evidence and level. Decide the level after writing the evidence."),
});

export type SiteSummary = z.infer<typeof SiteFacts>;
export type AreaEvidence = SiteSummary["areas"][number];

/** What counts as each area. Without it, Claude ticks every area a page mentions in passing. */
const AREA_RUBRIC = `What counts as working in each area:
- discovery: target ID/validation, screening, hit-to-lead, medicinal chemistry, antibody or library discovery, discovery research models.
- preclinical: GLP or non-GLP toxicology, safety pharmacology, DMPK/PK, IND-enabling animal studies.
- cmc: manufacturing drug substance or product, process development, formulation, GMP analytical and release testing.
- clinical: designing, running or managing human trials (sites, monitoring, patient recruitment, Phase I units, trial data management). Lab testing of samples from trials (clinical bioanalysis) is NOT clinical; it belongs with the lab's own area.
- regulatory: preparing or advising on regulatory strategy and submissions (IND, NDA, BLA, 510(k), meetings with FDA/EMA). Running studies "to support submissions" is NOT regulatory.
- quality: QA consulting, audits, compliance programs offered as a service. Holding your own GLP/GMP/ISO certificates is NOT quality.
- business_development: licensing, partnering, due diligence, fundraising advice.
- commercial: market access, pricing, launch, sales.`;

function instructions(type: CompanyType) {
  const role =
    type === "partner"
      ? "a service provider (CRO, CDMO, consultant or lab) that Gen2X may introduce to biotech clients. Focus on the services it offers, the stages and modalities it covers, and any quality credentials (GLP, GMP, ISO) it states."
      : "a biotech or medtech company looking for outside help with drug or device development. Focus on what it is developing (modality, indication, stage) and which kinds of outside help that implies.";
  return `You read a company's public website and write facts for an internal matching dossier. The company is ${role}

Rules:
- Use only what the pages say. If the pages don't say something, leave it out. Never guess revenue, headcount or partners.
- Every fact needs the URL of the page it came from, copied exactly from the page list.
- Keep each fact short and specific ("Runs GLP rodent and non-rodent toxicology studies"), not marketing language.
- If the pages are a parked domain, a login wall or a different company than the one named, say so in the summary and return no facts or areas.
- ${type === "partner" ? "For areas, an area is a service the company sells." : "For areas, an area is outside help the company's current work implies it needs."} Mark an area "main" only when it is a dedicated service line, page or headline offering; anything else is "mentioned".

${AREA_RUBRIC}`;
}

async function summarizeWithClaude(companyName: string, type: CompanyType, pages: Page[], avoid: string[]): Promise<FactInput[]> {
  const client = new Anthropic();
  const pageList = pages
    .map((p) => `<page url="${p.url}">\nTitle: ${p.title ?? "(none)"}\nDescription: ${p.description ?? "(none)"}\n\n${p.text}\n</page>`)
    .join("\n\n");

  const response = await client.beta.messages.parse({
    model: SUMMARY_MODEL,
    max_tokens: 4_000,
    // If the model declines or is overloaded, the API retries on its default fallback model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(SiteFacts) },
    system: instructions(type),
    messages: [{ role: "user", content: `Company: ${companyName}\n\n${pageList}${avoidNote(avoid)}` }],
  });

  if (response.stop_reason === "refusal") throw new Error("Claude declined to summarize this site");
  const parsed = response.parsed_output;
  if (!parsed) throw new Error(`No summary returned (stop reason: ${response.stop_reason})`);

  return factsFromSummary(parsed, pages, response.model);
}

/** Turn Claude's summary into dossier facts. Kept separate from the API call so it can be tested. */
export function factsFromSummary(parsed: SiteSummary, pages: Page[], model: string): FactInput[] {
  const known = new Set(pages.map((p) => p.url));
  const home = pages[0].url;
  const at = (url: string) => (known.has(url) ? url : home);
  // "areas" holds only the main ones, which the pre-filter treats as expertise. Areas the site
  // only mentions are kept apart: they can nudge a partner's rank but never qualify it.
  const main = [...new Set(parsed.areas.filter((a) => a.level === "main").map((a) => a.area))];
  const mentioned = [...new Set(parsed.areas.filter((a) => a.level === "mentioned").map((a) => a.area))].filter((a) => !main.includes(a));
  const facts: FactInput[] = [
    {
      source: "website",
      category: "summary",
      fact: parsed.summary,
      source_url: home,
      data: { areas: main, mentioned_areas: mentioned, area_evidence: parsed.areas, model },
    },
    ...parsed.facts.slice(0, 12).map((f) => ({ source: "website" as const, category: f.category, fact: f.fact, source_url: at(f.source_url) })),
  ];
  // Claude often skips credentials when it has many services to list, and the pre-filter ranks on
  // them, so keep any the keyword check finds that Claude's facts don't already mention.
  const stated = new Set(findCertifications(facts.map((f) => f.fact).join("\n")));
  const missed = basicSiteFacts(pages).filter((f) => f.category === "certification" && !stated.has(f.fact.replace(/ \(mentioned.*\)$/, "")));
  return [...facts, ...missed];
}

/** Facts an admin hid. Claude is asked to leave them out; the refresh also drops close matches. */
function avoidNote(avoid: string[]) {
  if (!avoid.length) return "";
  return `\n\nAn admin removed these facts from the dossier. Don't include them or anything that says the same thing:\n${avoid.map((f) => `- ${f}`).join("\n")}`;
}

/** No API key: the site's own description, plus credentials the pages mention. */
export function basicSiteFacts(pages: Page[]): FactInput[] {
  const home = pages[0];
  const facts: FactInput[] = [];
  const description = pages.map((p) => p.description).find(Boolean);
  if (description) {
    const { needs } = categorizeClient({ project_scope: description });
    facts.push({ source: "website", category: "summary", fact: description, source_url: home.url, data: { areas: needs, mentioned_areas: [], model: null } });
  }
  for (const page of pages) {
    for (const cert of findCertifications(page.text)) {
      if (facts.some((f) => f.category === "certification" && f.fact.startsWith(cert))) continue;
      facts.push({ source: "website", category: "certification", fact: `${cert} (mentioned on the website)`, source_url: page.url });
    }
  }
  return facts;
}

export async function websiteFacts(companyName: string, type: CompanyType, website: string, avoid: string[] = []): Promise<FactInput[]> {
  const pages = await readCompanySite(website);
  if (!process.env.ANTHROPIC_API_KEY) return basicSiteFacts(pages);
  try {
    return await summarizeWithClaude(companyName, type, pages, avoid);
  } catch (error) {
    // A failed summary shouldn't lose the whole source; keep the basic facts and say why.
    const reason = error instanceof Anthropic.APIError ? `Claude API error ${error.status}` : (error as Error).message;
    console.error(`Website summary failed for ${companyName}: ${reason}`);
    return basicSiteFacts(pages);
  }
}
