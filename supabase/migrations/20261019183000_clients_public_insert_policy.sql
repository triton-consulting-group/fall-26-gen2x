-- Let the public client intake form (/work-with-us) add rows to clients.
-- Anonymous visitors can insert only; they cannot read, update or delete.
-- New rows must keep the default status ('new') so the public can't set their own.

create policy "Public can submit client intake"
  on public.clients
  for insert
  to anon
  with check (status = 'new');
