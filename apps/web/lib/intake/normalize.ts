// Clean up submitted values before they are stored, and build the keys used to spot duplicates.
// No imports, so this runs the same in Server Actions, scripts and `node --test`.

/** Trim and collapse runs of whitespace ("  Acme   Bio " → "Acme Bio"). For names, not long text. */
export function cleanName(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

/** Trim long free text and drop trailing spaces and extra blank lines, keeping paragraphs. */
export function cleanLongText(value: string) {
  return value
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

export function emailDomain(email: string) {
  const at = email.lastIndexOf("@");
  return at === -1 ? "" : normalizeEmail(email.slice(at + 1));
}

/** Webmail providers: a shared domain here says nothing about the company. */
const PERSONAL_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "msn.com",
  "icloud.com",
  "me.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
  "gmx.com",
  "mail.com",
]);

export function isPersonalEmail(email: string) {
  return PERSONAL_EMAIL_DOMAINS.has(emailDomain(email));
}

/** Words that don't distinguish one company from another. */
const COMPANY_SUFFIXES = new Set([
  "inc",
  "incorporated",
  "llc",
  "ltd",
  "limited",
  "corp",
  "corporation",
  "co",
  "company",
  "gmbh",
  "ag",
  "sa",
  "bv",
  "plc",
  "lp",
  "llp",
  "pllc",
]);

/**
 * A comparison key for company names: "Marlowe Pharma, Inc." and "marlowe pharma" both give
 * "marlowepharma". Never stored or shown, only compared.
 */
export function companyKey(name: string) {
  const words = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
  if (words[0] === "the") words.shift();
  // "Smith & Co." → "smith": drop trailing suffixes and the "and" left before them.
  while (words.length > 1 && (COMPANY_SUFFIXES.has(words[words.length - 1]) || words[words.length - 1] === "and")) words.pop();
  return words.join("");
}

/** Expertise as stored in the partners.expertise text column: unique values, comma-separated. */
export function expertiseText(values: readonly string[] | string | null | undefined) {
  const list = Array.isArray(values) ? values : typeof values === "string" ? values.split(",") : [];
  const unique = [...new Set(list.map((v) => v.trim()).filter(Boolean))];
  return unique.length ? unique.join(",") : null;
}

const NAME_FIELDS = ["company_name", "contact_name"] as const;
const LONG_TEXT_FIELDS = ["project_scope", "technical_requirements", "capabilities", "timeline"] as const;

/**
 * Normalize a clients or partners row before insert or update. Only touches the fields it
 * knows about, so it is safe on partial rows (an admin edit, an intro form).
 */
export function normalizeRecord<T extends Record<string, unknown>>(row: T): T {
  const out: Record<string, unknown> = { ...row };
  for (const key of NAME_FIELDS) {
    if (typeof out[key] === "string") out[key] = cleanName(out[key]);
  }
  for (const key of LONG_TEXT_FIELDS) {
    if (typeof out[key] === "string") out[key] = cleanLongText(out[key]) || null;
  }
  if (typeof out.email === "string") out.email = normalizeEmail(out.email);
  if ("expertise" in out) out.expertise = expertiseText(out.expertise as string[] | string | null);
  return out as T;
}
