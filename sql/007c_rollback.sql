-- 007c_rollback.sql  -- removes the website content table (the public site then
-- shows its built-in defaults). Pictures uploaded to the "branding" bucket stay.
drop table if exists public.site_content;
