-- Send intros from the Gen2X inbox. An admin connects the inbox once (Google OAuth) and the
-- dashboard stores its refresh token, encrypted with EMAIL_TOKEN_SECRET, so it can create Gmail
-- drafts and send them. System email (Resend) is separate and doesn't use this table.

create table public.email_connections (
  provider text primary key check (provider in ('gmail')),
  email text not null,
  -- Encrypted in the app (AES-256-GCM); never stored in plain text.
  refresh_token text not null,
  scope text not null default '',
  connected_at timestamptz not null default now()
);

alter table public.email_connections enable row level security;
-- No policies: only the service role (the admin dashboard) can read the token.

alter table public.introductions
  add column gmail_draft_id text,
  add column gmail_message_id text,
  add column sent_from text;

comment on column public.introductions.gmail_draft_id is 'Draft in the connected Gmail inbox, until it is sent.';
comment on column public.introductions.gmail_message_id is 'Gmail message id once the intro was sent from the dashboard.';
comment on column public.introductions.sent_from is 'Address the intro was sent from, when sent from the dashboard.';
