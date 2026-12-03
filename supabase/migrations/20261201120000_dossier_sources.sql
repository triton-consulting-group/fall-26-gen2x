-- Public sources an admin can turn on and off for dossiers. Built-in sources (website, PubMed,
-- ClinicalTrials.gov, FDA 510(k)) use their own lookups; "site_search" sources are sites an admin
-- adds (news, newsletters, grant listings) that Claude searches for coverage of the company.
-- dossier_facts.source holds the key of the source a fact came from.

create table public.dossier_sources (
  key text primary key check (key ~ '^[a-z0-9_]{2,40}$'),
  name text not null check (char_length(name) between 1 and 80),
  kind text not null check (kind in ('website', 'pubmed', 'clinicaltrials', 'openfda', 'site_search')),
  -- Only for site_search: the site to search (no scheme or path) and what to look for there.
  domain text check (domain is null or domain ~ '^[a-z0-9.-]+\.[a-z]{2,}$'),
  focus text check (focus is null or char_length(focus) <= 300),
  applies_to text not null default 'both' check (applies_to in ('client', 'partner', 'both')),
  enabled boolean not null default true,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((kind = 'site_search') = (domain is not null))
);

alter table public.dossier_sources enable row level security;
-- No policies: only the service role (the admin dashboard) reads or writes sources.

insert into public.dossier_sources (key, name, kind, domain, focus, applies_to, enabled, sort_order) values
  ('website', 'Company website', 'website', null, null, 'both', true, 10),
  ('pubmed', 'PubMed', 'pubmed', null, null, 'both', true, 20),
  -- Gen2X works with preclinical therapeutics, so trials and device clearances are off by default.
  ('clinicaltrials', 'ClinicalTrials.gov', 'clinicaltrials', null, null, 'client', false, 30),
  ('openfda', 'FDA 510(k) database', 'openfda', null, null, 'client', false, 40),
  ('fierce_biotech', 'Fierce Biotech', 'site_search', 'fiercebiotech.com', 'News about the company: funding, deals, pipeline and leadership.', 'both', true, 50),
  ('biocom', 'Biocom California', 'site_search', 'biocom.org', 'Newsletters, member news and events that mention the company.', 'both', true, 60),
  ('sbir', 'SBIR grant awards', 'site_search', 'sbir.gov', 'SBIR or STTR grants awarded to the company.', 'client', true, 70),
  ('connect_sd', 'CONNECT San Diego', 'site_search', 'connect.org', 'Investment news, awards and programs that mention the company.', 'both', true, 80);
