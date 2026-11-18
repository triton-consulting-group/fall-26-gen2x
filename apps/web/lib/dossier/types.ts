// Shapes shared by the dossier fetchers, the refresh job and the dashboard.

export type CompanyType = "client" | "partner";

export type DossierSource = "website" | "clinicaltrials" | "openfda" | "pubmed" | "manual";

/** A fact a fetcher found, before it is stored. */
export type FactInput = {
  source: DossierSource;
  category: string;
  fact: string;
  source_url: string | null;
  source_date?: string | null;
  data?: Record<string, unknown>;
};

/** A stored row of public.dossier_facts. */
export type DossierFact = FactInput & {
  id: string;
  company_type: CompanyType;
  company_id: string;
  kind: "public" | "private";
  source_date: string | null;
  data: Record<string, unknown>;
  edited: boolean;
  /** Hidden by an admin: kept out of the dossier and the pre-filter, and not re-added on refresh. */
  hidden: boolean;
  fetched_at: string;
  created_at: string;
};

export const SOURCE_LABELS: Record<string, string> = {
  website: "Company website",
  clinicaltrials: "ClinicalTrials.gov",
  openfda: "FDA 510(k) database",
  pubmed: "PubMed",
  manual: "Added by an admin",
};

/** Public facts older than this are due for a refresh. */
export const STALE_AFTER_DAYS = 21;
