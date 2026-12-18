-- Gen2X's own 1-5 rating of each partner (SOW: partner records include ratings).
-- Set by an admin on the partner page. Internal only: shown in the dashboard and given to Claude as
-- track-record evidence when scoring matches; never shown to clients or partners or put in intro emails.
-- Nullable: most partners start unrated.

alter table public.partners
  add column if not exists rating smallint check (rating between 1 and 5),
  add column if not exists rating_note text check (char_length(rating_note) <= 1000);

comment on column public.partners.rating is 'Gen2X rating of the partner, 1 (poor) to 5 (excellent). Null = not rated.';
comment on column public.partners.rating_note is 'Why the partner has this rating (admin only).';
