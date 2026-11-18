// Company names as public databases spell them: "Butterfly Network, Inc." in openFDA,
// "Recursion Pharmaceuticals Inc." on ClinicalTrials.gov. Search with the bare name, then keep
// only records whose name is really this company.

import { companyKey } from "../intake/normalize.ts";

// Legal forms only. "Company" and "Co." stay, so "Random Company" isn't searched as "Random".
const SUFFIX = /[\s,]+(inc|incorporated|llc|ltd|limited|corp|corporation|gmbh|ag|sa|bv|plc|lp)\.?$/i;

/** "Marlowe Pharma, Inc." → "Marlowe Pharma". */
export function searchName(name: string) {
  let out = name.trim();
  while (SUFFIX.test(out)) out = out.replace(SUFFIX, "");
  return out.replace(/[\s,.]+$/, "");
}

/** True when a database record's company name is the same company (not just a similar word). */
export function sameCompany(recordName: string | null | undefined, companyName: string) {
  if (!recordName) return false;
  const a = companyKey(recordName);
  const b = companyKey(companyName);
  return a.length > 0 && b.length > 0 && a === b;
}
