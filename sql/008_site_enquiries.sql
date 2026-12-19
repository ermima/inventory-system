-- 008_site_enquiries.sql
-- Quote / enquiry requests sent from the public website.
-- NEW table only: nothing that the inventory uses is touched. Safe to run twice.
-- Rollback: sql/008c_rollback.sql

create table if not exists public.site_enquiries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  kind text not null default 'quote' check (kind in ('quote', 'bulk', 'distributor', 'general')),
  name text not null check (char_length(name) between 1 and 120),
  company text,
  email text,
  phone text,
  product text,
  product_slug text,
  quantity text,
  message text not null check (char_length(message) <= 4000),
  status text not null default 'new' check (status in ('new', 'handled')),
  handled_at timestamptz,
  handled_by text,
  ip_hash text,
  user_agent text,
  notified_at timestamptz,
  notify_error text
);

create index if not exists site_enquiries_created_idx on public.site_enquiries (created_at desc);
create index if not exists site_enquiries_status_idx on public.site_enquiries (status, created_at desc);
create index if not exists site_enquiries_ip_idx on public.site_enquiries (ip_hash, created_at desc);

-- Only the server (service role) may read or write. Visitors and staff accounts get no direct access.
alter table public.site_enquiries enable row level security;
revoke all on public.site_enquiries from anon, authenticated;
