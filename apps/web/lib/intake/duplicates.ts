// Flag submissions that look like the same company or person as an earlier one.
// Common case: a lead fills in the intro form, then the project-details form, and ends up as
// two rows. We only flag; an admin decides whether to merge or close one.

import { companyKey, emailDomain, isPersonalEmail, normalizeEmail } from "./normalize.ts";

export type DuplicateReason = "same_email" | "same_company" | "same_domain";

export const DUPLICATE_REASON_LABELS: Record<DuplicateReason, string> = {
  same_email: "same email",
  same_company: "same company name",
  same_domain: "same email domain",
};

export type IntakeIdentity = { id: string; company_name: string; email: string; created_at: string };

export type DuplicateHint = { id: string; company_name: string; reason: DuplicateReason; earlier: boolean };

/**
 * For each row, the other rows that look like the same company, strongest reason first.
 * `earlier` says whether the other row came in first (so this one is the likely duplicate).
 * Rows with no hints are left out of the map.
 */
export function findDuplicates(rows: readonly IntakeIdentity[]) {
  const keys: [DuplicateReason, (row: IntakeIdentity) => string][] = [
    ["same_email", (r) => normalizeEmail(r.email)],
    ["same_company", (r) => companyKey(r.company_name)],
    // A shared gmail.com means nothing; a shared company domain does.
    ["same_domain", (r) => (isPersonalEmail(r.email) ? "" : emailDomain(r.email))],
  ];

  const hints = new Map<string, DuplicateHint[]>();
  for (const [reason, keyOf] of keys) {
    const groups = new Map<string, IntakeIdentity[]>();
    for (const row of rows) {
      const key = keyOf(row);
      if (!key) continue;
      groups.set(key, [...(groups.get(key) ?? []), row]);
    }
    for (const group of groups.values()) {
      if (group.length < 2) continue;
      for (const row of group) {
        const list = hints.get(row.id) ?? [];
        for (const other of group) {
          // Keep only the strongest reason per pair; reasons are checked strongest first.
          if (other.id === row.id || list.some((h) => h.id === other.id)) continue;
          list.push({ id: other.id, company_name: other.company_name, reason, earlier: other.created_at < row.created_at });
        }
        hints.set(row.id, list);
      }
    }
  }
  return hints;
}
