-- 003b_allow_item_delete.sql
--
-- STEP B of 2. Run ONLY after:
--   1. 003a was run and its CHECK query returned 0, and
--   2. the new app version (that reads the saved item name/code) is deployed.
--
-- What it does
--   Lets an item be deleted even if it was sold before. The sale line is KEPT
--   (quantity, price, receipt) and only its item_id becomes empty. The saved
--   name, code, cost and branch from 003a keep the receipts and the profit
--   reports correct.
--
-- It does NOT delete anything by itself. It only changes what happens the day
-- someone deletes an item.
--
-- It takes a short lock on sold_items while the link is re-checked. Run it when
-- the shop is quiet. It runs in one transaction: if anything fails, nothing
-- changes.

begin;

-- Refuse to continue if 003a was not completed (protects the receipts).
do $$
begin
  if exists (
    select 1 from public.sold_items
    where item_id is not null and (item_name is null or item_code is null)
  ) then
    raise exception 'Run 003a first: some sale lines have no saved item name/code.';
  end if;
end $$;

alter table public.sold_items alter column item_id drop not null;

alter table public.sold_items drop constraint sold_items_item_id_fkey;

alter table public.sold_items
  add constraint sold_items_item_id_fkey
  foreign key (item_id) references public.items(id) on delete set null;

commit;

-- ============================ CHECK (read-only) ============================
-- select conname, pg_get_constraintdef(oid)
-- from pg_constraint where conname = 'sold_items_item_id_fkey';
-- Expected: FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE SET NULL
