-- 003c_rollback.sql
--
-- Undo STEP B (go back to "an item that was sold cannot be deleted").
-- Sale lines whose item was already deleted keep their saved name/code/cost and
-- an empty item_id; the old link allows an empty item_id, so this works.
--
-- The snapshot columns and trigger from 003a are harmless and are left in place.
-- To remove them too (only if you are sure nothing reads them any more), see the
-- commented lines at the bottom.

begin;

alter table public.sold_items drop constraint if exists sold_items_item_id_fkey;

alter table public.sold_items
  add constraint sold_items_item_id_fkey
  foreign key (item_id) references public.items(id);

commit;

-- Optional full removal of 003a (DESTROYS the saved item names on receipts):
-- drop trigger if exists trg_sold_items_snapshot_item on public.sold_items;
-- drop function if exists public.sold_items_snapshot_item();
-- alter table public.sold_items drop column if exists item_name,
--   drop column if exists item_code, drop column if exists item_cost_price,
--   drop column if exists item_store_id;
