-- Follow-up forms update the lead that already exists instead of creating a duplicate row.
--
-- Every client and partner gets a private detail_token. The team sends a link like
-- /work-with-us/project-details?t=<token> or /partner-with-us?t=<token>; the form then fills in
-- the rest of that same row through the functions below. Anonymous visitors still can't read or
-- update the tables directly: the functions touch one row, chosen by token, and only the follow-up
-- columns.
--
-- Also adds:
--   source                 where the lead came from (?src=bio2026 on any form URL)
--   previous_engagements   its own column on partners (was being appended to capabilities)

alter table public.clients
  add column if not exists source text,
  add column if not exists detail_token uuid not null default gen_random_uuid();

alter table public.partners
  add column if not exists source text,
  add column if not exists previous_engagements text,
  add column if not exists detail_token uuid not null default gen_random_uuid();

create unique index if not exists clients_detail_token_key on public.clients (detail_token);
create unique index if not exists partners_detail_token_key on public.partners (detail_token);

-- Who a detail link belongs to, so the form can greet them. Returns no row for an unknown token.

create or replace function public.get_client_detail_request(p_token uuid)
returns table (company_name text, contact_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.company_name::text, c.contact_name::text
  from public.clients c
  where c.detail_token = p_token;
$$;

create or replace function public.get_partner_detail_request(p_token uuid)
returns table (company_name text, contact_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.company_name::text, p.contact_name::text
  from public.partners p
  where p.detail_token = p_token;
$$;

-- Save the follow-up form onto the existing row. p_details is the validated form as JSON;
-- jsonb_populate_record casts each value to the column's own type. Returns false for an unknown token.

create or replace function public.submit_client_details(p_token uuid, p_details jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.clients;
begin
  d := jsonb_populate_record(null::public.clients, p_details);

  update public.clients c
  set project_scope = d.project_scope,
      budget_range = d.budget_range,
      timeline = d.timeline,
      technical_requirements = d.technical_requirements
  where c.detail_token = p_token;

  return found;
end;
$$;

create or replace function public.submit_partner_details(p_token uuid, p_details jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.partners;
begin
  d := jsonb_populate_record(null::public.partners, p_details);

  update public.partners p
  set expertise = d.expertise,
      capabilities = d.capabilities,
      previous_engagements = d.previous_engagements,
      preferred_deal_size = d.preferred_deal_size,
      availability = d.availability,
      geographic_focus = d.geographic_focus
  where p.detail_token = p_token;

  return found;
end;
$$;

revoke all on function public.get_client_detail_request(uuid) from public;
revoke all on function public.get_partner_detail_request(uuid) from public;
revoke all on function public.submit_client_details(uuid, jsonb) from public;
revoke all on function public.submit_partner_details(uuid, jsonb) from public;

grant execute on function public.get_client_detail_request(uuid) to anon, authenticated;
grant execute on function public.get_partner_detail_request(uuid) to anon, authenticated;
grant execute on function public.submit_client_details(uuid, jsonb) to anon, authenticated;
grant execute on function public.submit_partner_details(uuid, jsonb) to anon, authenticated;
