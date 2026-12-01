import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { requireAdminDb } from "@/lib/admin/db";
import { getDossiers } from "@/lib/dossier/store";
import { createAskClaude, matchModel, type MessagesClient } from "./claude";
import { runMatch, type LoadPublicFacts, type RunMatchResult } from "./run-match";

/**
 * Score one client against the pre-filtered partners and save the run.
 *
 * This is the server-side entry point for matching. Call it from a Server Action under /admin
 * (see docs/match-run.md). It checks the admin password first (requireAdminDb), so private
 * dossier facts are only ever read inside an authorized admin request. Never call it from a
 * public route. Needs ANTHROPIC_API_KEY; without it nothing is read or written.
 */
export async function runMatchForClient(clientId: string, extraContext?: string | null): Promise<RunMatchResult> {
  const db = await requireAdminDb();

  if (!process.env.ANTHROPIC_API_KEY) {
    return { ok: false, reason: "not_configured", message: "Matching isn't set up yet: ANTHROPIC_API_KEY is missing on the server. Nothing was saved." };
  }

  // Public facts only. Private facts are read separately, by getPrivateContext, for the companies being scored.
  const loadPublicFacts: LoadPublicFacts = (type, ids) => getDossiers(type, ids, "public");

  const askClaude = createAskClaude(new Anthropic() as unknown as MessagesClient, matchModel());
  return runMatch({ db, askClaude, loadPublicFacts }, { clientId, extraContext });
}
