-- Core Match.Bio tables, as described in the team's architecture doc.
-- The shared Supabase project already has these (created in the dashboard), so every statement
-- here is "if not exists": running it there changes nothing, and running it on a fresh or local
-- database creates the same structure. Columns match the live tables as of 2026-10-26.

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  contact_name text not null,
  email text not null,
  industry text,
  project_scope text,
  budget_range text,
  timeline text,
  technical_requirements text,
  status text not null default 'new',
  created_at timestamptz not null default now()
);

create table if not exists public.partners (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  contact_name text not null,
  email text not null,
  expertise text, -- comma-separated expertise values
  capabilities text,
  availability text,
  preferred_deal_size text,
  geographic_focus text,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists public.match_runs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  extra_context text,
  model text,
  prompt_version text,
  created_at timestamptz not null default now()
);

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  partner_id uuid not null references public.partners (id) on delete cascade,
  run_id uuid not null references public.match_runs (id) on delete cascade,
  fit_score numeric,
  match_rationale text,
  status text not null default 'suggested',
  created_at timestamptz not null default now()
);

create table if not exists public.introductions (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches (id) on delete cascade,
  email_draft text,
  final_email text,
  sent_at timestamptz,
  outcome text,
  deal_value numeric,
  referral_fee numeric,
  created_at timestamptz not null default now()
);

-- The dashboard sorts and filters by these.
alter table public.clients add column if not exists created_at timestamptz not null default now();
alter table public.partners add column if not exists created_at timestamptz not null default now();

-- Only the public intake forms may write (see the *_public_insert_policy migrations).
-- Everything else goes through the service role on the server.
alter table public.clients enable row level security;
alter table public.partners enable row level security;
alter table public.match_runs enable row level security;
alter table public.matches enable row level security;
alter table public.introductions enable row level security;
