-- 007_website_content.sql
--
-- The public website: one row that holds all the text, pictures and contact details
-- the manager edits in Settings -> Website.
--
-- ADDITIVE ONLY: one NEW table. Nothing existing is touched.
-- Same lock as the other Settings tables: row-level security ON, no access for
-- anon/authenticated. Only the app's server (service role) can read or write it.
-- An empty content ({}) means "show the built-in default website".
--
-- Safe to run twice. To remove: 007c_rollback.sql.

create table if not exists public.site_content (
  id          int primary key default 1 check (id = 1),
  content     jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  updated_by  text
);

insert into public.site_content (id) values (1) on conflict (id) do nothing;

alter table public.site_content enable row level security;
revoke all on public.site_content from anon, authenticated;

-- ============================ CHECK (read-only) ============================
-- select id, content, updated_at from public.site_content;
