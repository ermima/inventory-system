// src/app/(dashboard)/items/actions.ts
'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import type { InventoryItem } from '@/types/database'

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

  revalidatePath('/items')
  return { item: data[0] as unknown as InventoryItem }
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

  const { data, error } = await query.select('id')

  if (error) return { error: error.message }
  if (!data || data.length === 0) {
    return { error: 'Item was not updated. It no longer exists or you do not have permission.' }
  }

  revalidatePath('/items')
  return isActive ? {} : { archived: true }
}

export async function restoreItem(id: string): Promise<{ error?: string }> {
  const ctx = await requireManager()
  if (!ctx.ok) return { error: ctx.error }
  return setItemActive(ctx, id, true)
}

/**
 * Tries a real delete first. If the item is used in sales (foreign key error),
 * it is archived instead and `archived: true` is returned.
 */
export async function deleteItem(id: string): Promise<{ error?: string; archived?: boolean }> {
  const ctx = await requireManager()
  if (!ctx.ok) return { error: ctx.error }

  let query = ctx.supabase.from('items').delete().eq('id', id)
  if (ctx.role !== 'ADMIN' && ctx.storeId) query = query.eq('store_id', ctx.storeId)

  // .select('id') returns the rows that were REALLY deleted.
  const { data, error } = await query.select('id')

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

  revalidatePath('/items')
  return {}
}

/**
 * ADMIN ONLY. Permanently deletes every archived item (all branches).
 * Archived items that are still used by past receipts cannot be removed;
 * they stay archived and are counted in `kept`.
 * Each item is deleted on its own, so one blocked item never stops the others.
 * No database function is needed. Nothing is ever deleted that is not archived.
 */
export async function clearArchivedItems(): Promise<{
  error?: string
  deleted?: number
  kept?: number
  deletedIds?: string[]
}> {
  const ctx = await requireManager()
  if (!ctx.ok) return { error: ctx.error }
  if (ctx.role !== 'ADMIN') return { error: 'Only an administrator can clear archived items.' }

  const { data: archived, error: listError } = await ctx.supabase
    .from('items')
    .select('id')
    .eq('is_active', false) // only archived items are ever touched

  if (listError) return { error: listError.message }

  const ids = ((archived ?? []) as { id: string }[]).map((row) => row.id)
  const deletedIds: string[] = []
  let kept = 0
  let fatalError: string | undefined

  type Outcome = { deleted: boolean; id: string; fatal?: string }
  const CHUNK = 10

  for (let i = 0; i < ids.length && !fatalError; i += CHUNK) {
    const outcomes: Outcome[] = await Promise.all(
      ids.slice(i, i + CHUNK).map(async (id): Promise<Outcome> => {
        const { data, error } = await ctx.supabase.from('items').delete().eq('id', id).select('id')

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