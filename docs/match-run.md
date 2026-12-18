# Running a match

Scoring a client against the approved partners is a server-side function with two entry points.

## When it runs

1. **Automatically, when a client finishes the project-details form** (`/work-with-us/project-details`,
   with or without a follow-up link). `submitClientDetails` in `app/work-with-us/actions.ts` saves the
   project, then starts the client's first run with Next's `after()`, so the visitor doesn't wait. The
   short intro form (`/work-with-us`) doesn't trigger it, because it has no project details to score.
2. **By an admin**, with **Run matching** on the client page (`/admin/clients/<id>`). Use it for reruns,
   with optional extra context for Claude.

The automatic run only happens if the client has never been matched, so resubmitting a follow-up
link can't run up Claude calls. Failures are logged as `[auto-match]` in the server logs, and nothing
is saved; Run matching still works. The page sets `maxDuration = 120` because `after()` shares the
page's time limit and a run can take 30-60 seconds.

## Call

```ts
import { runMatchForClient, runMatchForNewClient } from "@/lib/matching/service";

// Admin Server Actions: checks the admin password (requireAdminDb) first.
const result = await runMatchForClient(clientId, extraContext /* optional text from the admin */);

// Public intake only, inside after(): uses the service-role client and skips clients already matched.
const auto = await runMatchForNewClient(clientId);
```

Both are server-only and read private dossier notes. Never return their results to a public visitor.
Pass `runMatchForNewClient` only a client id the server created or looked up itself, never an id
from the request.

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

`runMatchForNewClient` can also return `already_matched` (the client has a run already; not an error).

## Configuration

- `ANTHROPIC_API_KEY`: required, server only.
- `MATCH_MODEL`: optional. Defaults to `claude-sonnet-5-5`. **Confirm the exact API model id once the key exists.**
- Prompt version recorded on each run: `fit-score@<PROMPT_VERSION>` from `prompts/fit-score.ts`.

## Database

`supabase/migrations/20261128120000_match_scoring_fields.sql` documents the four `matches` columns
(already added by hand to the shared project) and adds `save_match_run`. Review it before applying it to the
shared database; `lib/matching/save-match-run.sql.test.ts` runs it against a throwaway local PostgreSQL.
