-- Dossier facts an admin has hidden (the × on a fact). Hidden facts stay out of the dossier view
-- and the pre-filter, and a refresh never brings them back. They can be restored.
alter table public.dossier_facts add column if not exists hidden boolean not null default false;
