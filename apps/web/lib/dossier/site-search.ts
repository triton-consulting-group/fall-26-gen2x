// Admin-added sources (Fierce Biotech, Biocom, SBIR, ...): Claude searches one site, and only that
// site, for coverage of the company and returns each item with its link. Links that aren't on that
// site or didn't come back from the search are dropped, so every fact points at a real page there.

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { SourceConfig } from "./sources.ts";
import type { CompanyType, FactInput } from "./types.ts";
import { SUMMARY_MODEL } from "./website.ts";

const MAX_ITEMS = 5;
const MAX_SEARCHES = 3;

const Coverage = z.object({
  items: z
    .array(
      z.object({
        title: z.string().describe("The page or article title."),
        url: z.string().describe("The page's URL, copied exactly from the search results."),
        date: z.string().nullable().describe("Publication date as YYYY-MM-DD, YYYY-MM or YYYY, or null if the page doesn't give one."),
        fact: z.string().describe("One or two plain sentences on what this page says about the company."),
      }),
    )
    .describe(`Up to ${MAX_ITEMS} pages about this company, newest first. Empty if nothing on the site is clearly about it.`),
});

export type Coverage = z.infer<typeof Coverage>;

function prompt(companyName: string, type: CompanyType, website: string | null, source: SourceConfig) {
  const who = type === "partner" ? "a service provider (CRO, CDMO, consultant or lab)" : "a biotech company";
  return `Search ${source.domain} for pages about ${companyName}, ${who}${website ? ` whose website is ${website}` : ""}.
${source.focus ? `Look for: ${source.focus}\n` : ""}
Rules:
- Only include pages that are clearly about this company. Skip companies with a similar name and pages that only list it among many others.
- Use only what the search results say. Don't guess.
- If nothing relevant turns up, return no items.`;
}

/** YYYY-MM-DD for the date column. A month becomes its first day; a bare year is too vague to store. */
export function sourceDate(value: string | null) {
  if (!value) return null;
  const m = value.trim().match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/);
  if (!m) return null;
  return `${m[1]}-${m[2]}-${m[3] ?? "01"}`;
}

/** Whether a URL is on the source's site (or a subdomain of it). */
export function onSite(url: string, domain: string) {
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
    return host === domain || host.endsWith(`.${domain}`);
  } catch {
    return false;
  }
}

/** Turn Claude's answer into facts. `found` holds the URLs the search returned, when known. */
export function factsFromCoverage(parsed: Coverage, source: SourceConfig, found: ReadonlySet<string>, model: string): FactInput[] {
  const seen = new Set<string>();
  const facts: FactInput[] = [];
  for (const item of parsed.items) {
    if (!onSite(item.url, source.domain!) || (found.size && !found.has(item.url)) || seen.has(item.url)) continue;
    seen.add(item.url);
    facts.push({
      source: source.key,
      category: "article",
      fact: item.fact.trim(),
      source_url: item.url,
      source_date: sourceDate(item.date),
      data: { title: item.title, model },
    });
    if (facts.length === MAX_ITEMS) break;
  }
  return facts;
}

export async function siteSearchFacts(companyName: string, type: CompanyType, website: string | null, source: SourceConfig): Promise<FactInput[]> {
  if (!source.domain) throw new Error("No site to search");
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("Needs the Claude API key");

  const response = await new Anthropic().beta.messages.parse({
    model: SUMMARY_MODEL,
    max_tokens: 4_000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(Coverage) },
    tools: [{ type: "web_search_20260209", name: "web_search", max_uses: MAX_SEARCHES, allowed_domains: [source.domain] }],
    messages: [{ role: "user", content: prompt(companyName, type, website, source) }],
  });

  if (response.stop_reason === "refusal") throw new Error("Claude declined to search this site");
  const parsed = response.parsed_output;
  if (!parsed) throw new Error(`No results returned (stop reason: ${response.stop_reason})`);

  const found = new Set<string>();
  for (const block of response.content) {
    if (block.type === "web_search_tool_result" && Array.isArray(block.content)) {
      for (const result of block.content) found.add(result.url);
    }
  }
  return factsFromCoverage(parsed, source, found, response.model);
}
