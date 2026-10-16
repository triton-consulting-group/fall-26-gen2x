# Contributing

## Workflow

1. Look through your assigned issues. Move them to **In Progress** on the project board once you've started.
2. Branch off `main`: `<type>/<issue#>-<short-name>`, for example `feat/21-client-intake-form` or `chore/6-ci`.
3. Keep PRs small with one issue per PR.
4. Open a PR using the template. Link the issue with `Closes #<n>`.
5. CI (lint, typecheck, test, build) must pass, and you need **1 approving review**. PMs review deliverables.
6. Squash-merge. Vercel deploys a preview for every PR and deploys `main` to staging.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `chore:`, `docs:`, `test:`, `refactor:`.

## Definition of done

- [ ] Acceptance criteria in the issue are met
- [ ] Lint, typecheck, and tests pass; new logic has tests
- [ ] No secrets in code. New env vars are added to `.env.example` and to Vercel
- [ ] Any DB change is a migration in `supabase/migrations/` (never edit the schema by hand in the dashboard)
- [ ] Docs updated if setup or behavior changed
- [ ] Tested on the PR preview deployment

## Rules

- **Secrets:** `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`, and `RESEND_API_KEY` stay server-side only. Never prefix them with `NEXT_PUBLIC_`.
- **Client data is confidential (NDA).** Use anonymized or fake data in seeds, tests, screenshots, and PRs.
- **Prompts are code.** They are versioned files, and every match run records the model and prompt version it used.
- **Decisions:** for anything hard to reverse, write a short ADR in `docs/decisions/`.

## Labels

- `type:` feature, chore, docs, deliverable, research, bug
- `area:` website, forms, database, matching, dashboard, email, infra, auth
- `priority:` P0 (blocks others), P1 (in scope), P2 (stretch)
