-- 003a_sold_items_snapshot.sql
--
-- STEP A of 2. ADDITIVE ONLY: nothing is deleted, no existing column or
-- constraint is changed. Safe to run more than once.
--
-- What it does
--   1. Adds 4 new columns to sold_items that keep a copy of the item's name,
--      code, cost price and branch as they were when the sale was made.
--   2. Adds a trigger so every NEW sale line fills those columns automatically
--      (works with process_checkout_v2 as it is: that function is not changed).
--   3. Fills the same columns for all EXISTING sale lines.
--
-- BEFORE YOU RUN: take a backup (Supabase > Database > Backups) and run this on
-- a test copy first.
--
-- Run it in the Supabase SQL Editor. Then run the CHECK queries at the bottom.

begin;

-- 1) New columns (all nullable, no default: existing rows are untouched)
alter table public.sold_items add column if not exists item_name       text;
alter table public.sold_items add column if not exists item_code       text;
alter table public.sold_items add column if not exists item_cost_price numeric;
alter table public.sold_items add column if not exists item_store_id   uuid;

-- 2) Trigger: copy the item's details into the new sale line.
--    Only fills what is missing, never overwrites a value that was given.
create or replace function public.sold_items_snapshot_item()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.item_id is not null
     and (new.item_name is null or new.item_code is null
          or new.item_cost_price is null or new.item_store_id is null)
  then
    select coalesce(new.item_name, i.name),
           coalesce(new.item_code, i.code),
           coalesce(new.item_cost_price, i.cost_price),
           coalesce(new.item_store_id, i.store_id)
      into new.item_name, new.item_code, new.item_cost_price, new.item_store_id
      from public.items i
     where i.id = new.item_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sold_items_snapshot_item on public.sold_items;
create trigger trg_sold_items_snapshot_item
  before insert on public.sold_items
  for each row execute function public.sold_items_snapshot_item();

-- 3) Fill the existing sale lines (only where still empty).
--    The trigger already exists, so a sale made while this runs is covered too.
update public.sold_items si
   set item_name       = coalesce(si.item_name,       i.name),
       item_code       = coalesce(si.item_code,       i.code),
       item_cost_price = coalesce(si.item_cost_price, i.cost_price),
       item_store_id   = coalesce(si.item_store_id,   i.store_id)
  from public.items i
 where i.id = si.item_id
   and (si.item_name is null or si.item_code is null
        or si.item_cost_price is null or si.item_store_id is null);

commit;

-- ============================ CHECK (read-only) ============================
-- Should return 0: sale lines that still have an item but no saved name.
-- (item_store_id may stay empty only for items that have no branch.)
--
-- select count(*) as lines_missing_snapshot
-- from public.sold_items
-- where item_id is not null and (item_name is null or item_code is null);
--
-- Spot check: compare the saved copy with the live item.
--
-- select si.item_name, i.name, si.item_code, i.code, si.item_cost_price, i.cost_price
-- from public.sold_items si join public.items i on i.id = si.item_id
-- limit 20;
