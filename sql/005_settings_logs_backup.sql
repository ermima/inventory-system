-- 005_settings_logs_backup.sql
--
-- Adds the tables and helper functions for:
--   * Settings  (company name, logos, brand colour)
--   * Activity logs (who did what, deleted automatically after N days)
--   * Backups   (history + the settings needed to e-mail a backup every day)
--
-- ADDITIVE ONLY. It creates NEW tables and NEW functions. It does not touch,
-- change or delete any existing table, column, row, function or policy.
--
-- Security: the new tables have row-level security ON and NO policy and no
-- grant for the public/anon/authenticated roles. Only the server of the app
-- (service role) can read or write them. The browser can never reach them.
--
-- Safe to run twice (everything is "if not exists" / "create or replace").
-- To remove it all again: run 005c_rollback.sql.

-- ------------------------------------------------------------------ settings
create table if not exists public.app_settings (
  id                   int primary key default 1 check (id = 1),   -- one single row
  company_name         text not null default 'GARDA',
  company_subtitle     text not null default 'Inventory',
  sidebar_logo_url     text,
  login_logo_url       text,
  favicon_url          text,
  brand_color          text not null default '#ed9a51'
                         check (brand_color ~ '^#[0-9a-fA-F]{6}$'),
  log_retention_days   int  not null default 7 check (log_retention_days between 1 and 90),
  backup_enabled       boolean not null default false,
  backup_recipients    text not null default '',
  backup_time          text not null default '23:00'
                         check (backup_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  smtp_host            text,
  smtp_port            int  default 587,
  smtp_secure          boolean default false,
  smtp_user            text,
  smtp_from_name       text,
  app_url              text,
  last_backup_at       timestamptz,
  last_backup_status   text,
  last_backup_message  text,
  updated_at           timestamptz not null default now(),
  updated_by           text
);

insert into public.app_settings (id) values (1) on conflict (id) do nothing;

-- ------------------------------------------------------------- activity logs
create table if not exists public.activity_logs (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  user_id     uuid,
  user_email  text,
  user_role   text,
  action      text not null,           -- e.g. auth.login, item.create, sale.checkout
  entity      text,                    -- e.g. item, sale, customer
  entity_id   text,
  summary     text,                    -- one human sentence
  details     jsonb,
  ip          text,
  user_agent  text
);

create index if not exists activity_logs_created_at_idx on public.activity_logs (created_at desc);
create index if not exists activity_logs_action_idx     on public.activity_logs (action);

-- ------------------------------------------------------------- backup history
create table if not exists public.backup_runs (
  id            bigint generated always as identity primary key,
  created_at    timestamptz not null default now(),
  kind          text not null,         -- auto | email | download
  status        text not null,         -- ok | error
  size_bytes    bigint,
  row_counts    jsonb,
  message       text,
  triggered_by  text
);

create index if not exists backup_runs_created_at_idx on public.backup_runs (created_at desc);

-- ------------------------------------------------------------------- lock down
alter table public.app_settings  enable row level security;
alter table public.activity_logs enable row level security;
alter table public.backup_runs   enable row level security;

revoke all on public.app_settings  from anon, authenticated;
revoke all on public.activity_logs from anon, authenticated;
revoke all on public.backup_runs   from anon, authenticated;

-- ------------------------------------------------- automatic clean-up of logs
-- Deletes logs older than the retention set in Settings (default 7 days) and
-- backup history older than 90 days. Returns how many logs were deleted.
create or replace function public.prune_activity_logs()
returns int
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  keep_days int;
  removed   int;
begin
  select log_retention_days into keep_days from public.app_settings where id = 1;
  keep_days := coalesce(keep_days, 7);

  delete from public.activity_logs
   where created_at < now() - make_interval(days => keep_days);
  get diagnostics removed = row_count;

  delete from public.backup_runs where created_at < now() - interval '90 days';

  return removed;
end;
$$;

-- --------------------------------------------- e-mail password (kept in Vault)
-- The SMTP password is never stored in a normal table. It is stored encrypted
-- in Supabase Vault and only these two functions (server only) can use it.
create or replace function public.set_smtp_password(p_password text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  existing uuid;
begin
  select id into existing from vault.secrets where name = 'backup_smtp_password';
  if existing is null then
    perform vault.create_secret(p_password, 'backup_smtp_password');
  else
    perform vault.update_secret(existing, p_password);
  end if;
end;
$$;

create or replace function public.get_smtp_password()
returns text
language sql
security definer
set search_path = pg_catalog, public
as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'backup_smtp_password';
$$;

create or replace function public.has_smtp_password()
returns boolean
language sql
security definer
set search_path = pg_catalog, public
as $$
  select exists (select 1 from vault.secrets where name = 'backup_smtp_password');
$$;

-- --------------------------------------------------- daily automatic backup
-- The database itself calls the app once a day (pg_cron + pg_net). The call is
-- protected by a random token that only lives in Vault and in this call.
create or replace function public.ensure_backup_token()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if not exists (select 1 from vault.secrets where name = 'backup_cron_token') then
    perform vault.create_secret(
      replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
      'backup_cron_token'
    );
  end if;
end;
$$;

create or replace function public.verify_backup_token(p_token text)
returns boolean
language sql
security definer
set search_path = pg_catalog, public
as $$
  select p_token is not null and p_token <> '' and exists (
    select 1 from vault.decrypted_secrets
     where name = 'backup_cron_token' and decrypted_secret = p_token
  );
$$;

-- Called by the schedule. Does nothing unless backups are switched on.
create or replace function public.trigger_daily_backup()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  cfg record;
  tok text;
begin
  select backup_enabled, app_url into cfg from public.app_settings where id = 1;
  if not coalesce(cfg.backup_enabled, false) or coalesce(cfg.app_url, '') = '' then
    return;
  end if;

  select decrypted_secret into tok from vault.decrypted_secrets where name = 'backup_cron_token';
  if tok is null then
    return;
  end if;

  perform net.http_post(
    url                  := cfg.app_url || '/api/cron/backup',
    headers              := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || tok),
    body                 := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
end;
$$;

-- Switch the daily schedule on/off. p_time is the LOCAL time (Ethiopia, UTC+3,
-- no daylight saving), e.g. '23:00'. The schedule itself runs in UTC.
create or replace function public.set_backup_schedule(p_enabled boolean, p_time text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  local_h int;
  local_m int;
  utc_h   int;
  expr    text;
begin
  if p_enabled then
    perform public.ensure_backup_token();
    local_h := split_part(p_time, ':', 1)::int;
    local_m := split_part(p_time, ':', 2)::int;
    utc_h   := ((local_h - 3) % 24 + 24) % 24;
    expr    := local_m::text || ' ' || utc_h::text || ' * * *';
    perform cron.schedule('inventory-daily-backup', expr, 'select public.trigger_daily_backup()');
    return expr;
  else
    begin
      perform cron.unschedule('inventory-daily-backup');
    exception when others then
      null;   -- it was not scheduled
    end;
    return 'off';
  end if;
end;
$$;

-- Daily clean-up of old logs (00:10 UTC = 03:10 in Ethiopia).
create or replace function public.schedule_log_cleanup()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  perform cron.schedule('inventory-prune-logs', '10 0 * * *', 'select public.prune_activity_logs()');
end;
$$;

-- Only the server (service role) may call these. Nobody else.
revoke all on function public.prune_activity_logs()              from public, anon, authenticated;
revoke all on function public.set_smtp_password(text)            from public, anon, authenticated;
revoke all on function public.get_smtp_password()                from public, anon, authenticated;
revoke all on function public.has_smtp_password()                from public, anon, authenticated;
revoke all on function public.ensure_backup_token()              from public, anon, authenticated;
revoke all on function public.verify_backup_token(text)          from public, anon, authenticated;
revoke all on function public.trigger_daily_backup()             from public, anon, authenticated;
revoke all on function public.set_backup_schedule(boolean, text) from public, anon, authenticated;
revoke all on function public.schedule_log_cleanup()             from public, anon, authenticated;

grant execute on function public.prune_activity_logs()              to service_role;
grant execute on function public.set_smtp_password(text)            to service_role;
grant execute on function public.get_smtp_password()                to service_role;
grant execute on function public.has_smtp_password()                to service_role;
grant execute on function public.ensure_backup_token()              to service_role;
grant execute on function public.verify_backup_token(text)          to service_role;
grant execute on function public.trigger_daily_backup()             to service_role;
grant execute on function public.set_backup_schedule(boolean, text) to service_role;
grant execute on function public.schedule_log_cleanup()             to service_role;

-- Speed (additive, safe): the pages filter and join on these columns.
create index if not exists sold_items_sale_id_idx    on public.sold_items (sale_id);
create index if not exists sold_items_item_id_idx    on public.sold_items (item_id);
create index if not exists sales_created_at_idx      on public.sales (created_at desc);
create index if not exists sales_customer_id_idx     on public.sales (customer_id);
create index if not exists daily_costs_created_at_idx on public.daily_costs (created_at desc);

-- ============================ CHECK (read-only) ============================
-- select count(*) from public.app_settings;                     -- expected 1
-- select to_regclass('public.activity_logs'), to_regclass('public.backup_runs');
