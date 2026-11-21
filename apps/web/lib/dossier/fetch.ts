// Fetching pages and APIs for the dossier. Company websites come from user-submitted data,
// so every request is checked first: http(s) only, no private or local addresses, a timeout
// and a size cap.

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const TIMEOUT_MS = 10_000;
const MAX_BYTES = 2_000_000;
const MAX_REDIRECTS = 4;

const USER_AGENT = "Gen2X-MatchBio-Dossier/0.1 (company research for partner matching)";

function isPrivateAddress(address: string) {
  if (isIP(address) === 6) {
    const a = address.toLowerCase();
    if (a.startsWith("::ffff:")) return isPrivateAddress(a.slice(7));
    return a === "::1" || a === "::" || a.startsWith("fc") || a.startsWith("fd") || a.startsWith("fe80");
  }
  const [a, b] = address.split(".").map(Number);
  return (
    a === 10 ||
    a === 127 ||
    a === 0 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}

async function assertPublicUrl(url: URL) {
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error(`Unsupported URL: ${url.href}`);
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (!addresses.length || addresses.some((a) => isPrivateAddress(a.address))) {
    throw new Error(`Refusing to fetch a private address: ${url.hostname}`);
  }
}

export type FetchedPage = { url: string; status: number; contentType: string; body: string };

/** GET a public URL, following redirects one at a time so each hop is checked. */
export async function fetchPublic(rawUrl: string, accept = "text/html,application/json"): Promise<FetchedPage> {
  let url = new URL(rawUrl);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicUrl(url);
    const res = await fetch(url, {
      redirect: "manual",
      headers: { "user-agent": USER_AGENT, accept },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      url = new URL(location, url);
      continue;
    }
    const reader = res.body?.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        break;
      }
      chunks.push(value);
    }
    const body = new TextDecoder().decode(Buffer.concat(chunks));
    return { url: url.href, status: res.status, contentType: res.headers.get("content-type") ?? "", body };
  }
  throw new Error(`Too many redirects: ${rawUrl}`);
}

/** GET JSON from a public API. Returns null on 404 (several APIs use it for "no results"). */
export async function fetchJson<T>(url: string): Promise<T | null> {
  const page = await fetchPublic(url, "application/json");
  if (page.status === 404) return null;
  if (page.status >= 400) throw new Error(`${new URL(url).hostname} returned ${page.status}`);
  return JSON.parse(page.body) as T;
}
