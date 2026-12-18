import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { requireAdminDb } from "@/lib/admin/db";
import { readDossiers } from "@/lib/dossier/store";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createAskClaude, matchModel, type MessagesClient } from "./claude";
import { runMatch, type LoadPublicFacts, type RunMatchResult } from "./run-match";

type AdminDb = ReturnType<typeof createSupabaseAdminClient>;

/**
 * Score one client against the pre-filtered partners and save the run.
 *
 * Entry point for the admin "Run matching" button (see docs/match-run.md). It checks the admin
 * password first (requireAdminDb), so private dossier facts are only read inside an authorized
 * admin request. Needs ANTHROPIC_API_KEY; without it nothing is read or written.
 */
export async function runMatchForClient(clientId: string, extraContext?: string | null): Promise<RunMatchResult> {
  return scoreClient(await requireAdminDb(), clientId, extraContext);
}

export type AutoMatchResult = RunMatchResult | { ok: false; reason: "already_matched"; message: string };

/**
 * Automatic first run after a client finishes the public intake (app/work-with-us/actions.ts).
 *
 * There is no admin request here, so this uses the service-role client directly. Only ever pass a
 * client id the server chose or looked up itself, never one read from the request, and never
 * return the result to the visitor: the run reads private notes. Runs only if the client has never
 * been matched, so resubmitting a follow-up link can't trigger repeat Claude calls; reruns go
 * through the admin button.
 */
export async function runMatchForNewClient(clientId: string): Promise<AutoMatchResult> {
  const db = createSupabaseAdminClient();
  const { count, error } = await db.from("match_runs").select("id", { count: "exact", head: true }).eq("client_id", clientId);
  if (error) throw new Error("Couldn't check earlier match runs");
  if (count) return { ok: false, reason: "already_matched", message: "This client already has a match run." };
  return scoreClient(db, clientId, null);
}

async function scoreClient(db: AdminDb, clientId: string, extraContext?: string | null): Promise<RunMatchResult> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return { ok: false, reason: "not_configured", message: "Matching isn't set up yet: ANTHROPIC_API_KEY is missing on the server. Nothing was saved." };
  }

  // Public facts only. Private facts are read separately, by getPrivateContext, for the companies being scored.
  const loadPublicFacts: LoadPublicFacts = (type, ids) => readDossiers(db, type, ids, "public");

  const askClaude = createAskClaude(new Anthropic() as unknown as MessagesClient, matchModel());
  return runMatch({ db, askClaude, loadPublicFacts }, { clientId, extraContext });
}
