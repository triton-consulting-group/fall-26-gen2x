// Read development areas out of a dossier so the pre-filter can use them alongside the forms.
// Website summaries carry the areas Claude (or the keyword fallback) found; an active trial
// means a client is doing clinical work now.

import type { NeedArea } from "../intake/categorize.ts";
import type { DossierFact } from "./types.ts";

const AREAS = new Set<NeedArea>(["discovery", "preclinical", "cmc", "clinical", "regulatory", "quality", "business_development", "commercial"]);

const ACTIVE_TRIAL = new Set(["RECRUITING", "NOT_YET_RECRUITING", "ACTIVE_NOT_RECRUITING", "ENROLLING_BY_INVITATION"]);

export function dossierAreas(facts: readonly Pick<DossierFact, "category" | "data">[]): NeedArea[] {
  const found = new Set<NeedArea>();
  for (const f of facts) {
    if (f.category === "summary" && Array.isArray(f.data?.areas)) {
      for (const a of f.data.areas) if (AREAS.has(a as NeedArea)) found.add(a as NeedArea);
    }
    if (f.category === "trial" && ACTIVE_TRIAL.has(String(f.data?.status ?? ""))) found.add("clinical");
  }
  return [...found];
}
