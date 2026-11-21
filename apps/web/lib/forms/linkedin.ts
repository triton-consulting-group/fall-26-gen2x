// Optional LinkedIn URL on the intake forms. URLs and "Open profile" links only:
// no LinkedIn API calls and no scraping (workflow doc, Integrations).

/**
 * Checks a LinkedIn profile or company URL and returns it in one standard form
 * (https, no query string or fragment, no trailing slash). Returns null if it isn't
 * a linkedin.com URL. Accepts links pasted without "https://".
 */
export function normalizeLinkedInUrl(raw: string): string | null {
  const text = raw.trim();
  if (!text || text.length > 300 || /\s/.test(text)) return null;

  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password || url.port) return null;

  // linkedin.com itself or a subdomain like www. or uk., never lookalikes such as linkedin.com.evil.com.
  const host = url.hostname.toLowerCase();
  if (host !== "linkedin.com" && !host.endsWith(".linkedin.com")) return null;

  const path = url.pathname.replace(/\/+$/, "");
  if (!path) return null; // the homepage isn't a profile

  return `https://${host}${path}`;
}

export const LINKEDIN_ERROR = "Please enter a LinkedIn URL, like linkedin.com/in/your-name.";
