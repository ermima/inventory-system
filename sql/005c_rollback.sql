-- 005c_rollback.sql
--
-- Removes EVERYTHING that 005 and 006 added: the settings, activity log and
-- backup history tables, their functions, the daily jobs and the logo bucket.
-- It does NOT touch any of your business data (items, sales, customers ...).
--
-- The indexes on sold_items / sales / daily_costs are harmless and are kept
-- (they only make pages faster). Their drop lines are at the bottom if you
-- really want them gone.

do $$
begin
  perform cron.unschedule('inventory-daily-backup');
exception when others then null;
end $$;

do $$
begin
  perform cron.unschedule('inventory-prune-logs');
exception when others then null;
end $$;

drop function if exists public.set_backup_schedule(boolean, text);
drop function if exists public.schedule_log_cleanup();
drop function if exists public.trigger_daily_backup();
drop function if exists public.verify_backup_token(text);
drop function if exists public.ensure_backup_token();
drop function if exists public.has_smtp_password();
drop function if exists public.get_smtp_password();
drop function if exists public.set_smtp_password(text);
drop function if exists public.prune_activity_logs();

drop table if exists public.backup_runs;
drop table if exists public.activity_logs;
drop table if exists public.app_settings;

delete from vault.secrets where name in ('backup_smtp_password', 'backup_cron_token');

-- Logo files (delete the files first; Supabase does not allow dropping a bucket with files in it):
--   delete from storage.objects where bucket_id = 'branding';
--   delete from storage.buckets where id = 'branding';

-- Optional: drop the speed indexes too
--   drop index if exists public.sold_items_sale_id_idx;
--   drop index if exists public.sold_items_item_id_idx;
--   drop index if exists public.sales_created_at_idx;
--   drop index if exists public.sales_customer_id_idx;
--   drop index if exists public.daily_costs_created_at_idx;
