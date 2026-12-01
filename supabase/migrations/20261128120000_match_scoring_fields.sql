-- Structured fit-score output on each match (prompt fit-score, see apps/web/lib/matching/).
-- NOT yet applied by this migration: review it with the team first.
--
-- criterion_scores, evidence, risks and questions were first added BY HAND to the shared Supabase
-- project, as nullable jsonb with no defaults. They are written down here so fresh databases get
-- the same columns. They are deliberately nullable with no default, exactly like the shared
-- database, so every environment matches; `if not exists` makes this a no-op where they exist.
-- Rows created before scoring existed (such as seed data) have null in all four.
--
--   criterion_scores  { capability|stage_fit|budget|timing|track_record: { score 0-10 or null, reason } }
--   evidence          [ { criterion, ref, fact_id, kind } ]  fact_id is a dossier_facts.id; no fact text is copied here
--   risks             [ { risk, evidence: [dossier_facts.id] } ]
--   questions         [ text ]  what to ask the client before introducing
-- fit_score stays the overall 0-100 number (computed in code) and match_rationale the one-sentence summary.

alter table public.matches add column if not exists criterion_scores jsonb;
alter table public.matches add column if not exists evidence jsonb;
alter table public.matches add column if not exists risks jsonb;
alter table public.matches add column if not exists questions jsonb;

-- Saves a match run and all its matches in one transaction, so a failed run leaves nothing behind.
-- Only the server (service role) may call it.
create or replace function public.save_match_run(
  p_client_id uuid,
  p_extra_context text,
  p_model text,
  p_prompt_version text,
  p_matches jsonb
) returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_run_id uuid;
begin
  if jsonb_typeof(p_matches) is distinct from 'array' or jsonb_array_length(p_matches) = 0 then
    raise exception 'p_matches must be a non-empty array';
  end if;

  insert into public.match_runs (client_id, extra_context, model, prompt_version)
  values (p_client_id, p_extra_context, p_model, p_prompt_version)
  returning id into v_run_id;

  insert into public.matches (client_id, partner_id, run_id, fit_score, match_rationale, criterion_scores, evidence, risks, questions)
  select
    p_client_id,
    m.partner_id,
    v_run_id,
    m.fit_score,
    m.match_rationale,
    coalesce(m.criterion_scores, '{}'::jsonb),
    coalesce(m.evidence, '[]'::jsonb),
    coalesce(m.risks, '[]'::jsonb),
    coalesce(m.questions, '[]'::jsonb)
  from jsonb_to_recordset(p_matches) as m(
    partner_id uuid,
    fit_score numeric,
    match_rationale text,
    criterion_scores jsonb,
    evidence jsonb,
    risks jsonb,
    questions jsonb
  );

  return v_run_id;
end;
$$;

revoke all on function public.save_match_run(uuid, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.save_match_run(uuid, text, text, text, jsonb) to service_role;
