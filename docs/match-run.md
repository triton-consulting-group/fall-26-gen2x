# Running a match (server-side interface)

Scoring a client against the approved partners is a server-side function. There is no Run Matching
button yet; this page says what a button or Server Action needs to call.

## Call

```ts
import { runMatchForClient } from "@/lib/matching/service";

const result = await runMatchForClient(clientId, extraContext /* optional text from the admin */);
```

`runMatchForClient` is server-only. It checks the admin password itself (`requireAdminDb`), so call
it from a Server Action under `/admin`, like the other admin actions. Never call it from a public
route: it reads private dossier notes.

## What it does

1. Loads the client and the approved partners, and runs the existing pre-filter (top 5, partners
   already matched with this client are skipped).
2. Reads public dossier facts (`kind = 'public'`) and, for only this client and the shortlisted
   partners, private facts (`kind = 'private'`, `lib/matching/private-context.ts`).
3. Builds the prompt with `lib/matching/prompts/fit-score.ts` and sends it to Claude from the server.
4. Validates the reply with Zod (`lib/matching/score-schema.ts`): criterion names and 0-10/null
   scores, and every cited fact id must be one that was supplied. Nothing is repaired or invented.
5. Computes the overall 0-100 score in code with `overallScore()`.
6. Saves the run and all its matches in one transaction (`save_match_run`). If anything fails, nothing is saved.

Saved on each `matches` row: `fit_score`, `match_rationale` (summary), `criterion_scores`,
`evidence` (links to `dossier_facts` ids, no note text), `risks`, `questions`. The four jsonb
columns are null on matches created before scoring existed.

## Result

```ts
{ ok: true, runId, matches, recommended: string[] }
| { ok: false, reason, message, details?: string[] }
```

| `reason` | Meaning | Suggested UI text |
|---|---|---|
| `not_configured` | `ANTHROPIC_API_KEY` is missing on the server | `message` |
| `client_not_found` | Unknown client id | `message` |
| `no_candidates` | No partner passed the pre-filter; `details` lists the notes | `message` plus `details` |
| `claude_failed` | The API call failed, was refused or was cut off | `message` |
| `invalid_response` | Claude's reply failed validation; `details` has field paths only | `message` |
| `save_failed` | The database write failed | `message` |

`message` is safe to show to an admin. No failure saves anything, and none includes note text.

## What the UI still needs

- A Server Action that calls `runMatchForClient`, then `revalidatePath("/admin/clients/" + clientId)`.
  `useActionState` with a pending label works well (see `app/components/admin/dossier-refresh.tsx`).
  A run takes several seconds.
- Disable the button while pending (two quick runs would create two runs).
- `MatchReview` currently shows only `fit_score` and `match_rationale`. Showing `criterion_scores`,
  `evidence`, `risks` and `questions` is a UI change.

## Configuration

- `ANTHROPIC_API_KEY`: required, server only.
- `MATCH_MODEL`: optional. Defaults to `claude-sonnet-5-5`. **Confirm the exact API model id once the key exists.**
- Prompt version recorded on each run: `fit-score@<PROMPT_VERSION>` from `prompts/fit-score.ts`.

## Database

`supabase/migrations/20261128120000_match_scoring_fields.sql` documents the four `matches` columns
(already added by hand to the shared project) and adds `save_match_run`. Review it before applying it to the
shared database; `lib/matching/save-match-run.sql.test.ts` runs it against a throwaway local PostgreSQL.
