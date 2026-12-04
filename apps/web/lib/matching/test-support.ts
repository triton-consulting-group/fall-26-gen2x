// Synthetic data and an in-memory fake Supabase client for the matching tests.
// Everything here is made up (CONTRIBUTING: no real client data in tests). Not imported by app code.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { DossierFact } from "../dossier/types.ts";

export const CLIENT = "00000000-0000-4000-8000-0000000000c1";
export const OTHER_CLIENT = "00000000-0000-4000-8000-0000000000c9";
export const HARBOR = "00000000-0000-4000-8000-0000000000a1";
export const LAKESIDE = "00000000-0000-4000-8000-0000000000a2";
export const OTHER_PARTNER = "00000000-0000-4000-8000-0000000000a9";

export const SECRET = {
  client: "SYNTH-CLIENT-NOTE: founder wants to sign before Q2",
  harbor: "SYNTH-HARBOR-NOTE: strong past intro, quick on turnaround",
  lakeside: "SYNTH-LAKESIDE-NOTE: slow to respond on last intro",
  otherClient: "SYNTH-OTHER-CLIENT-NOTE: unrelated confidential note",
  otherPartner: "SYNTH-OTHER-PARTNER-NOTE: unrelated confidential note",
};

let seq = 0;
export function fact(over: Partial<DossierFact> & Pick<DossierFact, "company_type" | "company_id">): DossierFact {
  seq += 1;
  return {
    id: `10000000-0000-4000-8000-${String(seq).padStart(12, "0")}`,
    kind: "public",
    source: "website",
    category: "service",
    fact: "Synthetic fact",
    source_url: "https://example.test/page",
    source_date: null,
    data: {},
    edited: false,
    hidden: false,
    fetched_at: "2026-01-01T00:00:00Z",
    created_at: `2026-01-01T00:00:${String(seq % 60).padStart(2, "0")}Z`,
    ...over,
  };
}

export function privateNote(type: "client" | "partner", id: string, text: string, over: Partial<DossierFact> = {}) {
  return fact({ company_type: type, company_id: id, kind: "private", source: "note" as DossierFact["source"], category: "note", fact: text, source_url: null, ...over });
}

export function baseTables() {
  const base = { created_at: "2026-01-01T00:00:00Z" };
  return {
    clients: [
      { id: CLIENT, company_name: "Acme Bio (synthetic)", industry: "biotech", project_scope: "GLP toxicology study for a small molecule before IND", technical_requirements: "GLP-compliant", budget_range: "150k_500k", timeline: "3_6_months", status: "new", ...base },
      { id: OTHER_CLIENT, company_name: "Other Co (synthetic)", industry: "biotech", project_scope: "Antibody discovery", technical_requirements: null, budget_range: null, timeline: null, status: "new", ...base },
    ],
    partners: [
      { id: HARBOR, company_name: "Harbor CRO (synthetic)", expertise: "preclinical", capabilities: "GLP toxicology for small molecules", availability: "now", preferred_deal_size: "150k_500k", geographic_focus: "san_diego", status: "approved", ...base },
      { id: LAKESIDE, company_name: "Lakeside Labs (synthetic)", expertise: "preclinical", capabilities: "Rodent toxicology studies", availability: "limited", preferred_deal_size: "150k_500k", geographic_focus: "boston", status: "approved", ...base },
      { id: OTHER_PARTNER, company_name: "Elsewhere Inc (synthetic)", expertise: "preclinical", capabilities: "GLP toxicology", availability: "now", preferred_deal_size: "150k_500k", geographic_focus: "austin", status: "pending", ...base },
    ],
    matches: [] as Record<string, unknown>[],
    match_runs: [] as Record<string, unknown>[],
    dossier_facts: [
      fact({ company_type: "client", company_id: CLIENT, fact: "Lead program is a small-molecule oncology drug" }),
      fact({ company_type: "partner", company_id: HARBOR, category: "certification", fact: "GLP (mentioned on the website)" }),
      fact({ company_type: "partner", company_id: LAKESIDE, fact: "Runs rodent toxicology studies" }),
      privateNote("client", CLIENT, SECRET.client),
      privateNote("partner", HARBOR, SECRET.harbor),
      privateNote("partner", LAKESIDE, SECRET.lakeside),
      privateNote("client", OTHER_CLIENT, SECRET.otherClient),
      privateNote("partner", OTHER_PARTNER, SECRET.otherPartner),
    ] as DossierFact[],
  };
}

export type Tables = ReturnType<typeof baseTables>;
type Row = Record<string, unknown>;

export type FakeOptions = {
  /** Make dossier_facts ignore every filter, to prove the code filters again itself. */
  leakyFacts?: boolean;
  /** Make save_match_run fail, like a database error that rolls the transaction back. */
  rpcError?: boolean;
  /** Error to return when reading dossier_facts. */
  factsError?: { code: string };
};

/** Minimal stand-in for the Supabase query builder: select / eq / in / order / maybeSingle. */
export function fakeDb(tables: Tables, options: FakeOptions = {}) {
  const log = { rpc: [] as { name: string; args: Row }[], factQueries: [] as { eq: [string, unknown][]; in: [string, unknown[]][] }[] };

  function from(name: string) {
    let rows = [...((tables as unknown as Record<string, Row[]>)[name] ?? [])];
    const q = { eq: [] as [string, unknown][], in: [] as [string, unknown[]][] };
    if (name === "dossier_facts") log.factQueries.push(q);
    const leaky = name === "dossier_facts" && options.leakyFacts;
    const builder = {
      select: () => builder,
      eq(column: string, value: unknown) {
        q.eq.push([column, value]);
        if (!leaky) rows = rows.filter((r) => r[column] === value);
        return builder;
      },
      in(column: string, values: unknown[]) {
        q.in.push([column, values]);
        if (!leaky) rows = rows.filter((r) => values.includes(r[column]));
        return builder;
      },
      order(column: string) {
        rows.sort((a, b) => String(a[column]).localeCompare(String(b[column])));
        return builder;
      },
      maybeSingle: () => Promise.resolve({ data: rows[0] ?? null, error: null }),
      then: (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
        Promise.resolve(name === "dossier_facts" && options.factsError ? { data: null, error: options.factsError } : { data: rows, error: null }).then(resolve, reject),
    };
    return builder;
  }

  async function rpc(name: string, args: Row) {
    log.rpc.push({ name, args });
    if (options.rpcError) return { data: null, error: { message: "boom" } };
    // One transaction: the run and every match go in together.
    const runId = `20000000-0000-4000-8000-${String(tables.match_runs.length + 1).padStart(12, "0")}`;
    tables.match_runs.push({ id: runId, client_id: args.p_client_id });
    for (const m of args.p_matches as Row[]) tables.matches.push({ ...m, run_id: runId, client_id: args.p_client_id });
    return { data: runId, error: null };
  }

  return { db: { from, rpc } as unknown as SupabaseClient, log };
}

/** Rows as the real service would load them: public facts only, keyed by company id. */
export function publicFactsLoader(tables: Tables) {
  return async (type: "client" | "partner", ids: readonly string[]) => {
    const map = new Map<string, DossierFact[]>();
    for (const f of tables.dossier_facts) {
      if (f.company_type === type && ids.includes(f.company_id) && f.kind === "public") map.set(f.company_id, [...(map.get(f.company_id) ?? []), f]);
    }
    return map;
  };
}
