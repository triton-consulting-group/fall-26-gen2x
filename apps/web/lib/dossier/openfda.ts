// openFDA device 510(k) clearances: devices a medtech client has cleared, with dates.
// Docs: https://open.fda.gov/apis/device/510k/

import { toDate } from "./clinicaltrials.ts";
import { fetchJson } from "./fetch.ts";
import { sameCompany, searchName } from "./names.ts";
import type { FactInput } from "./types.ts";

export type FdaClearance = {
  k_number?: string;
  applicant?: string;
  device_name?: string;
  decision_date?: string;
  decision_description?: string;
  product_code?: string;
  advisory_committee_description?: string;
  clearance_type?: string;
};

export function clearanceFacts(companyName: string, records: FdaClearance[]): FactInput[] {
  return records
    .filter((r) => r.k_number && sameCompany(r.applicant, companyName))
    .map((r) => ({
      source: "openfda" as const,
      category: "device_clearance",
      fact: `510(k) ${r.k_number}: ${r.device_name ?? "device"}${r.advisory_committee_description ? ` (${r.advisory_committee_description})` : ""} — ${r.decision_description ?? "decision on file"}`,
      source_url: `https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfpmn/pmn.cfm?ID=${r.k_number}`,
      source_date: toDate(r.decision_date),
      data: {
        k_number: r.k_number,
        device_name: r.device_name ?? null,
        product_code: r.product_code ?? null,
        panel: r.advisory_committee_description ?? null,
        clearance_type: r.clearance_type ?? null,
        applicant: r.applicant,
      },
    }));
}

export async function deviceClearanceFacts(companyName: string, max = 10): Promise<FactInput[]> {
  // openFDA wants quotes around a phrase and '+' between words.
  const phrase = searchName(companyName).replace(/["\\]/g, "").replace(/\s+/g, "+");
  const url = `https://api.fda.gov/device/510k.json?search=applicant:"${encodeURIComponent(phrase).replace(/%2B/g, "+")}"&limit=${max * 2}&sort=decision_date:desc`;
  // openFDA answers 404 when nothing matches.
  const res = await fetchJson<{ results?: FdaClearance[] }>(url);
  return clearanceFacts(companyName, res?.results ?? []).slice(0, max);
}
