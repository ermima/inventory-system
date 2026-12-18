// src/app/(dashboard)/items/actions.ts
'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import type { InventoryItem } from '@/types/database'
import type { RestockRecord } from './itemFilters'
import { logActivity } from '@/lib/activity'

const ITEM_SELECT = '*, stores(name)'

/**
 * Server actions can be called by ANY logged-in user, so we re-check the
 * role here instead of trusting the UI.
 */
async function requireManager() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false as const, error: 'You must be signed in.' }

  const { data: roleData } = await supabase
    .from('user_roles')
    .select('role, store_id')
    .eq('id', user.id)
    .single()

  const role = roleData?.role ?? 'SELLS'
  if (role === 'SELLS') {
    return { ok: false as const, error: 'You do not have permission to manage inventory.' }
  }

  return {
    ok: true as const,
    supabase,
    user: { id: user.id, email: user.email ?? null },
    role: role as string,
    storeId: (roleData?.store_id as string | null) ?? null,
  }
}

function parseItemForm(formData: FormData) {
  const text = (key: string) => String(formData.get(key) ?? '').trim()
  const num = (key: string) => {
    const raw = text(key)
    return raw === '' ? NaN : Number(raw)
  }

  const code = text('code')
  const name = text('name')
  const type = text('type')
  const unit = text('unit')
  const cost_price = num('cost_price')
  const price = num('price')
  const stock_quantity = num('stock_quantity')
  const store_id = text('store_id')

  if (!code || !name || !type || !unit) {
    return { error: 'Code, name, type and unit are required.' } as const
  }
  for (const [label, value] of [
    ['Cost price', cost_price],
    ['Selling price', price],
    ['Stock quantity', stock_quantity],
  ] as const) {
    if (!Number.isFinite(value) || value < 0) {
      return { error: `${label} must be a number of 0 or more.` } as const
    }
  }

  return {
    values: { code, name, type, unit, cost_price, price, stock_quantity },
    store_id,
  } as const
}

function friendlyError(error: { code?: string; message: string }) {
  if (error.code === '23505') {
    return 'An item with this code already exists. It may be archived: tick "Show archived" to check, or use a different code.'
  }
  if (error.code === '23503') {
    return 'This item is used in other records (sales, purchases or stock movements) so it cannot be deleted. Set its stock to 0 instead.'
  }
  return error.message
}

export async function addItem(
  formData: FormData
): Promise<{ error?: string; item?: InventoryItem }> {
  const ctx = await requireManager()
  if (!ctx.ok) return { error: ctx.error }

  const parsed = parseItemForm(formData)
  if ('error' in parsed) return { error: parsed.error }

  // Managers with an assigned branch can only add to their own branch.
  const store_id = ctx.role !== 'ADMIN' && ctx.storeId ? ctx.storeId : parsed.store_id
  if (!store_id) return { error: 'Please select a branch / store.' }

  const { data, error } = await ctx.supabase
    .from('items')
    .insert({ ...parsed.values, store_id })
    .select(ITEM_SELECT)
    .single()

  if (error) return { error: friendlyError(error) }

  logActivity({
    action: 'item.create',
    entity: 'item',
    entityId: (data as { id?: string } | null)?.id,
    summary: `Added item ${parsed.values.name} (${parsed.values.code}) with stock ${parsed.values.stock_quantity}`,
    details: { ...parsed.values, store_id },
  })
  revalidatePath('/items')
  return { item: data as unknown as InventoryItem }
}

export async function updateItem(
  id: string,
  formData: FormData
): Promise<{ error?: string; item?: InventoryItem }> {
  const ctx = await requireManager()
  if (!ctx.ok) return { error: ctx.error }

  const parsed = parseItemForm(formData)
  if ('error' in parsed) return { error: parsed.error }

  const store_id = ctx.role !== 'ADMIN' && ctx.storeId ? ctx.storeId : parsed.store_id
  const values = store_id ? { ...parsed.values, store_id } : parsed.values

  let query = ctx.supabase.from('items').update(values).eq('id', id)
  if (ctx.role !== 'ADMIN' && ctx.storeId) query = query.eq('store_id', ctx.storeId)

  const { data, error } = await query.select(ITEM_SELECT)

  if (error) return { error: friendlyError(error) }
  if (!data || data.length === 0) {
    return { error: 'Item was not updated. It no longer exists or you do not have permission.' }
  }

  logActivity({
    action: 'item.update',
    entity: 'item',
    entityId: id,
    summary: `Edited item ${parsed.values.name} (${parsed.values.code})`,
    details: { ...parsed.values },
  })
  revalidatePath('/items')
  return { item: data[0] as unknown as InventoryItem }
}

/**
 * Add stock to an EXISTING item (a delivery arrived) instead of registering it
 * again, and optionally update its prices at the same time.
 *
 * The new stock is "current + added", and the write only succeeds if the stock
 * is still what we just read. So if a sale (or another person) changes the stock
 * at the same moment, nothing is overwritten: we re-read and try again.
 * No database function is needed.
 */
export async function restockItem(
  id: string,
  formData: FormData
): Promise<{ error?: string; item?: InventoryItem; added?: number; historyWarning?: string }> {
  const ctx = await requireManager()
  if (!ctx.ok) return { error: ctx.error }

  const text = (key: string) => String(formData.get(key) ?? '').trim()

  const added = Number(text('add_quantity'))
  if (!text('add_quantity') || !Number.isFinite(added) || added <= 0) {
    return { error: 'Enter how many to add (a number greater than 0).' }
  }

  // Prices are optional: blank means "keep the current price".
  const prices: { cost_price?: number; price?: number } = {}
  for (const key of ['cost_price', 'price'] as const) {
    const raw = text(key)
    if (raw === '') continue
    const value = Number(raw)
    if (!Number.isFinite(value) || value < 0) {
      return { error: `${key === 'price' ? 'Selling price' : 'Cost price'} must be a number of 0 or more.` }
    }
    prices[key] = value
  }

  // Managers with an assigned branch can only touch their own branch's items.
  const branchId = ctx.role !== 'ADMIN' ? ctx.storeId : null

  const MAX_ATTEMPTS = 4
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    let readQuery = ctx.supabase.from('items').select('stock_quantity, is_active, cost_price, price').eq('id', id)
    if (branchId) readQuery = readQuery.eq('store_id', branchId)
    const { data: rows, error: readError } = await readQuery.limit(1)

    if (readError) return { error: friendlyError(readError) }
    const current = rows?.[0] as
      | { stock_quantity: number | string; is_active: boolean | null; cost_price: number | string; price: number | string }
      | undefined
    if (!current) return { error: 'Item not found, or it belongs to another branch.' }
    if (current.is_active === false) {
      return { error: 'This item is archived. Restore it first, then add stock.' }
    }

    const before = Number(current.stock_quantity)
    // Round to 6 decimals so 0.1 + 0.2 never becomes 0.30000000000000004
    const after = Math.round((before + added) * 1e6) / 1e6

    let writeQuery = ctx.supabase
      .from('items')
      .update({ stock_quantity: after, ...prices })
      .eq('id', id)
      .eq('stock_quantity', before) // only if the stock is still what we read
    if (branchId) writeQuery = writeQuery.eq('store_id', branchId)
    const { data, error } = await writeQuery.select(ITEM_SELECT)

    if (error) return { error: friendlyError(error) }

    if (data && data.length > 0) {
      const saved = data[0] as unknown as InventoryItem

      // Record the restock in the item's history. The stock is already saved, so
      // if this fails the restock still stands and we only warn about the history.
      const { error: historyError } = await ctx.supabase.from('item_restocks').insert({
        item_id: id,
        quantity_added: added,
        stock_before: before,
        stock_after: after,
        cost_price: Number(saved.cost_price),
        selling_price: Number(saved.price),
        previous_cost_price: Number(current.cost_price),
        previous_selling_price: Number(current.price),
        created_by: ctx.user.id,
        created_by_email: ctx.user.email,
      })

      logActivity({
        action: 'item.restock',
        entity: 'item',
        entityId: id,
        summary: `Added ${added} stock to ${saved.name} (${saved.code}): ${before} -> ${after}`,
        details: { added, before, after, cost_price: Number(saved.cost_price), selling_price: Number(saved.price) },
      })
      revalidatePath('/items')
      return {
        item: saved,
        added,
        historyWarning: historyError ? historyProblem(historyError) : undefined,
      }
    }

    // 0 rows and no error: either the stock just changed (try again with the new
    // value) or the database policy refuses the update.
    let checkQuery = ctx.supabase.from('items').select('stock_quantity').eq('id', id)
    if (branchId) checkQuery = checkQuery.eq('store_id', branchId)
    const { data: check } = await checkQuery.limit(1)
    const now = check?.[0] as { stock_quantity: number | string } | undefined
    if (!now) return { error: 'Item not found. It may have been deleted.' }
    if (Number(now.stock_quantity) === before) {
      return {
        error:
          'The stock was not updated. The database policy (RLS) on "items" does not allow this update for your role.',
      }
    }
    // stock changed under us: loop and read it again
  }

  return { error: 'The stock keeps changing (another sale or user is updating this item). Please try again.' }
}

function historyProblem(error: { code?: string; message: string }) {
  // 42P01 = table does not exist; PGRST205 = table not in the API schema cache
  if (error.code === '42P01' || error.code === 'PGRST205') {
    return 'Restock history is not set up yet. Run item_restocks.sql in Supabase.'
  }
  return error.message
}

/** The latest restocks of one item (newest first), for the "Item Details" window. */
export async function getItemRestocks(
  itemId: string
): Promise<{ error?: string; records?: RestockRecord[] }> {
  const ctx = await requireManager()
  if (!ctx.ok) return { error: ctx.error }

  // Make sure this person is allowed to see the item (branch managers: own branch only).
  let itemQuery = ctx.supabase.from('items').select('id').eq('id', itemId)
  if (ctx.role !== 'ADMIN' && ctx.storeId) itemQuery = itemQuery.eq('store_id', ctx.storeId)
  const { data: found, error: itemError } = await itemQuery.limit(1)
  if (itemError) return { error: itemError.message }
  if (!found || found.length === 0) return { error: 'Item not found, or it belongs to another branch.' }

  const { data, error } = await ctx.supabase
    .from('item_restocks')
    .select(
      'id, created_at, quantity_added, stock_before, stock_after, cost_price, selling_price, previous_cost_price, previous_selling_price, created_by_email'
    )
    .eq('item_id', itemId)
    .order('created_at', { ascending: false })
    .limit(100)

  if (error) return { error: historyProblem(error) }

  const num = (v: unknown) => (v === null || v === undefined ? null : Number(v))
  const records = ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    created_at: String(r.created_at),
    quantity_added: Number(r.quantity_added),
    stock_before: Number(r.stock_before),
    stock_after: Number(r.stock_after),
    cost_price: Number(r.cost_price),
    selling_price: Number(r.selling_price),
    previous_cost_price: num(r.previous_cost_price),
    previous_selling_price: num(r.previous_selling_price),
    created_by_email: (r.created_by_email as string | null) ?? null,
  }))
  return { records }
}

/**
 * Soft delete / restore. Archived items stay in the database (so old receipts
 * keep working) but are hidden from normal lists.
 */
type ManagerContext = Extract<Awaited<ReturnType<typeof requireManager>>, { ok: true }>

async function setItemActive(
  ctx: ManagerContext,
  id: string,
  isActive: boolean
): Promise<{ error?: string; archived?: boolean }> {
  let query = ctx.supabase.from('items').update({ is_active: isActive }).eq('id', id)
  if (ctx.role !== 'ADMIN' && ctx.storeId) query = query.eq('store_id', ctx.storeId)

  const { data, error } = await query.select('id, name, code')

  if (error) return { error: error.message }
  if (!data || data.length === 0) {
    return { error: 'Item was not updated. It no longer exists or you do not have permission.' }
  }

  const row = data[0] as { name?: string; code?: string }
  logActivity({
    action: isActive ? 'item.restore' : 'item.archive',
    entity: 'item',
    entityId: id,
    summary: `${isActive ? 'Restored' : 'Archived'} item ${row.name ?? ''} (${row.code ?? ''})`,
  })
  revalidatePath('/items')
  return isActive ? {} : { archived: true }
}

export async function restoreItem(id: string): Promise<{ error?: string }> {
  const ctx = await requireManager()
  if (!ctx.ok) return { error: ctx.error }
  return setItemActive(ctx, id, true)
}

/**
 * An item that was never sold is deleted for real. An item that appears in sales
 * is archived instead (`archived: true`): it disappears from the shop and lists,
 * and only an administrator can remove it for good with "Clear all archived".
 *
 * This check is explicit because, once sold lines no longer block deleting an
 * item (sql/003b), the database would no longer force the archive by itself.
 * If we cannot tell whether the item was sold, we archive: that is the safe side.
 */
export async function deleteItem(id: string): Promise<{ error?: string; archived?: boolean }> {
  const ctx = await requireManager()
  if (!ctx.ok) return { error: ctx.error }

  const { count: soldCount, error: soldCheckError } = await ctx.supabase
    .from('sold_items')
    .select('id', { count: 'exact', head: true })
    .eq('item_id', id)

  if (soldCheckError || (soldCount ?? 0) > 0) return setItemActive(ctx, id, false)

  let query = ctx.supabase.from('items').delete().eq('id', id)
  if (ctx.role !== 'ADMIN' && ctx.storeId) query = query.eq('store_id', ctx.storeId)

  // .select() returns the rows that were REALLY deleted.
  const { data, error } = await query.select('id, name, code')

  if (error) {
    // 23503 = foreign key violation: the item is used in sold_items.
    // Deleting it would break receipts and reports, so archive it instead.
    if (error.code === '23503') return setItemActive(ctx, id, false)
    return { error: friendlyError(error) }
  }

  // Row-Level Security does not raise an error when it blocks a delete:
  // it just deletes 0 rows. Without this check the UI would claim success.
  if (!data || data.length === 0) {
    return {
      error:
        'The item was not deleted. It does not exist or the database policy (RLS) does not allow you to delete it.',
    }
  }

  const gone = data[0] as { name?: string; code?: string }
  logActivity({
    action: 'item.delete',
    entity: 'item',
    entityId: id,
    summary: `Deleted item ${gone.name ?? ''} (${gone.code ?? ''})`,
  })
  revalidatePath('/items')
  return {}
}

/**
 * ADMIN or MANAGER. Permanently deletes every archived item.
 * A branch manager only deletes the archived items of their own branch;
 * an administrator (or a manager without a branch) deletes all branches.
 *
 * Past receipts are NOT affected: since sql/003b a sale line keeps the item's
 * name, code and cost even after the item is gone. Items still linked to other
 * records stay archived and are counted in `kept`.
 * Each item is deleted on its own, so one blocked item never stops the others.
 * Nothing is ever deleted that is not archived.
 */
export async function clearArchivedItems(): Promise<{
  error?: string
  deleted?: number
  kept?: number
  deletedIds?: string[]
}> {
  const ctx = await requireManager()
  if (!ctx.ok) return { error: ctx.error }

  // A branch manager only touches their own branch (same rule as the other actions).
  const branchId = ctx.role !== 'ADMIN' ? ctx.storeId : null

  let archivedQuery = ctx.supabase
    .from('items')
    .select('id, name, code')
    .eq('is_active', false) // only archived items are ever touched
  if (branchId) archivedQuery = archivedQuery.eq('store_id', branchId)

  const { data: archived, error: listError } = await archivedQuery

  if (listError) return { error: listError.message }

  const archivedRows = (archived ?? []) as { id: string; name?: string; code?: string }[]
  const ids = archivedRows.map((row) => row.id)
  const deletedIds: string[] = []
  let kept = 0
  let fatalError: string | undefined

  type Outcome = { deleted: boolean; id: string; fatal?: string }
  const CHUNK = 10

  for (let i = 0; i < ids.length && !fatalError; i += CHUNK) {
    const outcomes: Outcome[] = await Promise.all(
      ids.slice(i, i + CHUNK).map(async (id): Promise<Outcome> => {
        // is_active = false again here: never delete an item that was restored in the meantime.
        let deleteQuery = ctx.supabase.from('items').delete().eq('id', id).eq('is_active', false)
        if (branchId) deleteQuery = deleteQuery.eq('store_id', branchId)
        const { data, error } = await deleteQuery.select('id')

        if (error) {
          // 23503 = foreign key violation: a past receipt still uses this item.
          if (error.code === '23503') return { id, deleted: false }
          return { id, deleted: false, fatal: error.message }
        }
        // No error but no row deleted: blocked by a database policy, so it stays.
        return { id, deleted: !!data && data.length > 0 }
      })
    )

    for (const outcome of outcomes) {
      if (outcome.deleted) deletedIds.push(outcome.id)
      else if (outcome.fatal) fatalError ??= outcome.fatal
      else kept += 1
    }
  }

  if (deletedIds.length > 0 || kept > 0) {
    const deletedSet = new Set(deletedIds)
    logActivity({
      action: 'item.clear_archived',
      entity: 'item',
      summary: `Permanently deleted ${deletedIds.length} archived item${deletedIds.length === 1 ? '' : 's'}${kept > 0 ? ` (${kept} kept)` : ''}`,
      details: {
        deleted: deletedIds.length,
        kept,
        items: archivedRows.filter((r) => deletedSet.has(r.id)).slice(0, 50).map((r) => `${r.name ?? ''} (${r.code ?? ''})`),
      },
    })
  }

  revalidatePath('/items')

  return {
    error: fatalError
      ? `Stopped after an error (${fatalError}). ${deletedIds.length} item${deletedIds.length === 1 ? ' was' : 's were'} already deleted.`
      : undefined,
    deleted: deletedIds.length,
    kept,
    deletedIds,
  }
}