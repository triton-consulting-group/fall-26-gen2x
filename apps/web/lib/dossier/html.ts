// Pull the readable parts out of a company web page without a DOM library: title, meta
// description, visible text, and links to the pages that describe what the company does.

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", reg: "®", trade: "™", copy: "©" };

export function decodeEntities(text: string) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : whole;
    }
    return ENTITIES[code.toLowerCase()] ?? whole;
  });
}

const squash = (text: string) => decodeEntities(text).replace(/\s+/g, " ").trim();

function metaContent(html: string, key: string) {
  // Attribute order varies: <meta name="x" content="y"> or <meta content="y" property="x">.
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const name = tag.match(/\b(?:name|property)\s*=\s*["']([^"']+)["']/i)?.[1];
    if (name?.toLowerCase() !== key) continue;
    const content = tag.match(/\bcontent\s*=\s*"([^"]*)"|\bcontent\s*=\s*'([^']*)'/i);
    const value = content?.[1] ?? content?.[2];
    if (value) return squash(value);
  }
  return null;
}

/** Words in a link or path that point to a page describing the company or its services. */
const DETAIL_PAGE = /\b(about|company|who-we-are|services|capabilities|solutions|platform|technology|science|pipeline|expertise|what-we-do|quality|certifications?|accreditations?)\b/i;

export type PageExtract = {
  title: string | null;
  description: string | null;
  text: string;
  /** Same-site links that likely describe the company, best first. */
  detailLinks: string[];
};

export function extractPage(html: string, pageUrl: string, maxText = 12_000): PageExtract {
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const description = metaContent(html, "description") ?? metaContent(html, "og:description");

  const body = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|template|iframe|head)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(nav|footer)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|section|article|li|h[1-6]|tr|br)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  const text = body
    .split("\n")
    .map(squash)
    .filter((line) => line.length > 2)
    .join("\n")
    .slice(0, maxText);

  const base = new URL(pageUrl);
  const seen = new Set<string>([base.origin + base.pathname]);
  const scored: [string, number][] = [];
  for (const m of html.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let url: URL;
    try {
      url = new URL(decodeEntities(m[1]), base);
    } catch {
      continue;
    }
    if (url.hostname.replace(/^www\./, "") !== base.hostname.replace(/^www\./, "")) continue;
    if (!/^https?:$/.test(url.protocol) || /\.(pdf|jpe?g|png|gif|zip|docx?)$/i.test(url.pathname)) continue;
    const key = url.origin + url.pathname.replace(/\/$/, "");
    if (seen.has(key) || seen.has(key + "/")) continue;
    const label = squash(m[2].replace(/<[^>]+>/g, " "));
    const hit = DETAIL_PAGE.test(url.pathname) ? 2 : DETAIL_PAGE.test(label) ? 1 : 0;
    if (!hit) continue;
    seen.add(key);
    // Shallow pages first: /services beats /services/oncology/biomarkers.
    scored.push([key, hit * 10 - url.pathname.split("/").filter(Boolean).length]);
  }
  scored.sort((a, b) => b[1] - a[1]);

  return { title: title ? squash(title) : null, description, text, detailLinks: scored.map(([u]) => u) };
}

/** Quality and regulatory credentials a CRO or CDMO usually lists on its site. */
const CERTIFICATIONS: [string, RegExp][] = [
  ["GLP", /\bGLP\b|good laboratory practice/i],
  ["GMP", /\bc?GMP\b|good manufacturing practice/i],
  ["GCP", /\bGCP\b|good clinical practice/i],
  ["ISO 13485", /\bISO[\s-]*13485\b/i],
  ["ISO 9001", /\bISO[\s-]*9001\b/i],
  ["ISO 17025", /\bISO(?:\/IEC)?[\s-]*17025\b/i],
  ["CLIA", /\bCLIA\b/],
  ["CAP accredited", /\bCAP[\s-]accredit/i],
  ["AAALAC", /\bAAALAC\b/i],
  ["FDA registered", /\bFDA[\s-]registered\b/i],
];

/** Credentials mentioned anywhere in the text. A mention, not proof: shown as "mentioned on site". */
export function findCertifications(text: string) {
  return CERTIFICATIONS.filter(([, re]) => re.test(text)).map(([name]) => name);
}
