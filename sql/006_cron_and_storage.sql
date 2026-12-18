-- 006_cron_and_storage.sql
--
-- STEP 2 of 2 (run after 005). Turns on the two Supabase extensions used for
-- the automatic daily jobs, schedules the log clean-up, and creates the public
-- picture folder ("bucket") for logos.
--
-- ADDITIVE ONLY: nothing existing is changed or deleted.
--
-- pg_cron : lets the database run a job every day.
-- pg_net  : lets the database call the app's backup address.
-- branding: a PUBLIC bucket (logos are shown to everybody, even on the login
--           page). Only pictures, max 1 MB each. Uploading is possible only
--           from the app's server, never from the browser.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Old logs are deleted every day.
select public.schedule_log_cleanup();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'branding', 'branding', true, 1048576,
  array['image/png', 'image/jpeg', 'image/webp', 'image/x-icon', 'image/vnd.microsoft.icon']
)
on conflict (id) do nothing;

-- ============================ CHECK (read-only) ============================
-- select jobname, schedule from cron.job;     -- inventory-prune-logs  10 0 * * *
-- select id, public from storage.buckets where id = 'branding';
