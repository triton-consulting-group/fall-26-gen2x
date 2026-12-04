// One scoring run for one client: pre-filter the approved partners, gather public and private
// dossier facts, ask Claude for fit scores, validate the reply, and save it.
//
// Everything that can fail (loading, Claude, validation) happens before the single write, and the
// write is one database function call (save_match_run) that inserts the run and all its matches
// in one transaction. So a failed run leaves nothing behind.
//
// This file takes its database client and Claude call as arguments so it can be tested with fakes.
// lib/matching/service.ts wires in the real ones behind the admin password check.

import type { SupabaseClient } from "@supabase/supabase-js";
import { expertiseFromDb } from "../admin/schema.ts";
import { dossierProfile, dossierAreas } from "../dossier/areas.ts";
import type { DossierFact } from "../dossier/types.ts";
import type { NeedArea } from "../intake/categorize.ts";
import { getPrivateContext } from "./private-context.ts";
import { prefilterPartners } from "./prefilter.ts";
import {
  buildFitScoreMessage,
  CRITERIA,
  dossierToFacts,
  overallScore,
  PROMPT_ID,
  PROMPT_VERSION,
  SYSTEM_PROMPT,
  type FitScoreInput,
  type FitScorePartner,
} from "./prompts/fit-score.ts";
import { validateFitScoreResponse, type ValidatedPartnerScore } from "./score-schema.ts";

export const MATCH_PROMPT_VERSION = `${PROMPT_ID}@${PROMPT_VERSION}`;

/** Sends the prompt to Claude and returns the reply text and the model that answered. */
export type AskClaude = (system: string, user: string) => Promise<{ text: string; model: string }>;

/** Public dossier facts per company id. Must return only kind = 'public' rows. */
export type LoadPublicFacts = (type: "client" | "partner", ids: readonly string[]) => Promise<Map<string, DossierFact[]>>;

export type RunMatchDeps = { db: SupabaseClient; askClaude: AskClaude; loadPublicFacts: LoadPublicFacts };

export type RunMatchResult =
  | { ok: true; runId: string; matches: number; recommended: string[] }
  | { ok: false; reason: "client_not_found" | "not_configured" | "no_candidates" | "claude_failed" | "invalid_response" | "save_failed"; message: string; details?: string[] };

/** One row of `matches` as saved by save_match_run. Evidence holds dossier_facts ids, not text. */
export type MatchInsert = {
  partner_id: string;
  fit_score: number | null;
  match_rationale: string;
  criterion_scores: Record<string, { score: number | null; reason: string }>;
  evidence: { criterion: string; ref: string; fact_id: string; kind: "public" | "private" }[];
  risks: { risk: string; evidence: string[] }[];
  questions: string[];
};

/** Turn one validated score into a `matches` row, resolving cited short ids to dossier_facts ids. */
export function matchInsertFor(score: ValidatedPartnerScore, ids: Record<string, string>, noteRefs: ReadonlySet<string>): MatchInsert {
  const link = (criterion: string, refs: string[]) =>
    [...new Set(refs)].flatMap((ref) => (ids[ref] ? [{ criterion, ref, fact_id: ids[ref], kind: noteRefs.has(ref) ? ("private" as const) : ("public" as const) }] : []));

  return {
    partner_id: score.partner_id,
    fit_score: overallScore(score.criteria),
    match_rationale: score.summary,
    criterion_scores: Object.fromEntries(CRITERIA.map((c) => [c.key, { score: score.criteria[c.key].score, reason: score.criteria[c.key].reason }])),
    evidence: [
      ...CRITERIA.flatMap((c) => link(c.key, score.criteria[c.key].evidence)),
      ...score.risks.flatMap((r) => link("risk", r.evidence)),
    ],
    risks: score.risks.map((r) => ({ risk: r.risk, evidence: link("risk", r.evidence).map((e) => e.fact_id) })),
    questions: score.questions_for_client,
  };
}

type PartnerRecord = {
  id: string;
  company_name: string;
  expertise: string[];
  capabilities: string | null;
  availability: string | null;
  preferred_deal_size: string | null;
  geographic_focus: string | null;
  status: string;
};

function unwrap<T>(res: { data: unknown; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`Couldn't read ${what}`);
  return res.data as T;
}

export async function runMatch(deps: RunMatchDeps, request: { clientId: string; extraContext?: string | null }): Promise<RunMatchResult> {
  const { db } = deps;

  const client = unwrap<Record<string, string | null> | null>(await db.from("clients").select("*").eq("id", request.clientId).maybeSingle(), "the client");
  if (!client) return { ok: false, reason: "client_not_found", message: "That client is not on this dashboard." };

  const [partnerRows, matchedRows, clientPublic] = await Promise.all([
    db.from("partners").select("*").eq("status", "approved"),
    db.from("matches").select("partner_id").eq("client_id", request.clientId),
    deps.loadPublicFacts("client", [request.clientId]),
  ]);
  const partners = unwrap<(Omit<PartnerRecord, "expertise"> & { expertise: string | null })[]>(partnerRows, "partners").map((p): PartnerRecord => ({ ...p, expertise: expertiseFromDb(p.expertise) }));
  const already = unwrap<{ partner_id: string }[]>(matchedRows, "matches").map((m) => m.partner_id);
  const publicOnly = (rows: DossierFact[] | undefined) => (rows ?? []).filter((r) => r.kind === "public");

  const partnerPublic = await deps.loadPublicFacts("partner", partners.map((p) => p.id));
  const clientPublicFacts = publicOnly(clientPublic.get(request.clientId));

  // Reuse the existing pre-filter with the same public-dossier inputs as scripts/prefilter-notes.ts.
  const shortlist = prefilterPartners(
    {
      project_scope: client.project_scope,
      technical_requirements: client.technical_requirements,
      budget_range: client.budget_range,
      timeline: client.timeline,
      dossierNeeds: dossierAreas(clientPublicFacts) as NeedArea[],
    },
    partners.map((p) => {
      const profile = dossierProfile(publicOnly(partnerPublic.get(p.id)));
      return {
        id: p.id,
        company_name: p.company_name,
        expertise: p.expertise,
        capabilities: p.capabilities,
        availability: p.availability,
        preferred_deal_size: p.preferred_deal_size,
        status: p.status,
        dossierAreas: profile.areas,
        dossierMentionedAreas: profile.mentionedAreas,
        dossierCertifications: profile.certifications,
        dossierText: profile.text,
      };
    }),
    { excludePartnerIds: already },
  );
  if (!shortlist.candidates.length) {
    return { ok: false, reason: "no_candidates", message: "No partners passed the pre-filter.", details: shortlist.notes };
  }
  const chosen = shortlist.candidates.map((c) => partners.find((p) => p.id === c.partner.id)!);

  // Private context: only this client and these candidates. Missing notes just mean empty lists.
  const priv = await getPrivateContext(db, { clientId: request.clientId, partnerIds: chosen.map((p) => p.id) });

  const clientFacts = dossierToFacts([...clientPublicFacts, ...priv.client], { facts: "C", notes: "N" });
  const ids: Record<string, string> = { ...clientFacts.ids };
  const noteRefs = new Set<string>(clientFacts.notes.map((n) => n.id));
  const allowedClient = new Set<string>([...clientFacts.facts, ...clientFacts.notes].map((f) => f.id));
  const allowedPartners = new Map<string, Set<string>>();

  const candidates: FitScoreInput["candidates"] = chosen.map((p, i) => {
    const rows = [...publicOnly(partnerPublic.get(p.id)), ...(priv.partners.get(p.id) ?? [])];
    const f = dossierToFacts(rows, { facts: `P${i + 1}-`, notes: `P${i + 1}-N` });
    Object.assign(ids, f.ids);
    for (const n of f.notes) noteRefs.add(n.id);
    allowedPartners.set(p.id, new Set([...f.facts, ...f.notes].map((x) => x.id)));
    return { partner: p satisfies FitScorePartner, facts: f.facts, notes: f.notes };
  });

  const input: FitScoreInput = {
    client: {
      company_name: client.company_name ?? "",
      industry: client.industry,
      project_scope: client.project_scope,
      budget_range: client.budget_range,
      timeline: client.timeline,
      technical_requirements: client.technical_requirements,
      needs: shortlist.needs,
    },
    clientFacts: clientFacts.facts,
    clientNotes: clientFacts.notes,
    candidates,
    extraContext: request.extraContext ?? null,
  };

  let reply: { text: string; model: string };
  try {
    reply = await deps.askClaude(SYSTEM_PROMPT, buildFitScoreMessage(input));
  } catch {
    return { ok: false, reason: "claude_failed", message: "Claude couldn't score this run. Nothing was saved." };
  }

  const checked = validateFitScoreResponse(reply.text, { client: allowedClient, partners: allowedPartners });
  if (!checked.ok) {
    return { ok: false, reason: "invalid_response", message: "Claude's reply didn't match the scoring format. Nothing was saved.", details: checked.errors };
  }

  const rows = checked.data.scores.map((s) => matchInsertFor(s, ids, noteRefs));
  const saved = await db.rpc("save_match_run", {
    p_client_id: request.clientId,
    p_extra_context: request.extraContext ?? null,
    p_model: reply.model,
    p_prompt_version: MATCH_PROMPT_VERSION,
    p_matches: rows,
  });
  if (saved.error || typeof saved.data !== "string") {
    return { ok: false, reason: "save_failed", message: "The run couldn't be saved. Nothing was saved." };
  }
  return { ok: true, runId: saved.data, matches: rows.length, recommended: checked.data.recommended };
}
