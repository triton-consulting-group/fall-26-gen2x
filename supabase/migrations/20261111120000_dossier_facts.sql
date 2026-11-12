-- Per-company dossier: facts about a client or partner, each with where it came from.
-- Public facts are fetched from the web (company website, ClinicalTrials.gov, openFDA, PubMed)
-- and refreshed every few weeks. Private facts (notes, Slack, Folk) use the same table with
-- kind = 'private'. Admins can edit or remove any fact; edited facts survive a refresh.

create table if not exists public.dossier_facts (
  id uuid primary key default gen_random_uuid(),
  company_type text not null check (company_type in ('client', 'partner')),
  company_id uuid not null,
  kind text not null default 'public' check (kind in ('public', 'private')),
  -- Where the fact came from: website, clinicaltrials, openfda, pubmed, manual, ...
  source text not null,
  -- What the fact is about: summary, service, certification, trial, device_clearance, publication, note, ...
  category text not null,
  fact text not null,
  source_url text,
  -- Date on the source itself (trial start, clearance date, publication date), when it has one.
  source_date date,
  -- Raw fields from the source (phase, status, NCT id, ...) for matching and display.
  data jsonb not null default '{}'::jsonb,
  -- True once an admin edits the fact, so a refresh won't overwrite it.
  edited boolean not null default false,
  fetched_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists dossier_facts_company_idx on public.dossier_facts (company_type, company_id);

-- Only the server (service role) reads and writes dossiers.
alter table public.dossier_facts enable row level security;

-- The company website the public lookups start from. Filled from the work email domain when
-- empty, and editable by admins.
alter table public.clients add column if not exists website text;
alter table public.partners add column if not exists website text;
