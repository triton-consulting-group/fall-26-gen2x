-- Let the public partner application form (/partner-with-us) add rows to partners.
-- Anonymous visitors can insert only; they cannot read, update or delete.
-- New rows must keep the default status ('new') so the public can't approve themselves.

create policy "Public can submit partner application"
  on public.partners
  for insert
  to anon
  with check (status = 'new');
