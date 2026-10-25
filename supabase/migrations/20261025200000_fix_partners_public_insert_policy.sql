-- Fix the public insert policy on partners.
-- partners.status defaults to 'pending', but the earlier policy only allowed status = 'new',
-- so every public partner submission would have been rejected.
-- Covers both partner forms: /join-our-network (intro) and /partner-with-us (application).

drop policy if exists "Public can submit partner application" on public.partners;

create policy "Public can submit partner forms"
  on public.partners
  for insert
  to anon
  with check (status = 'pending');
