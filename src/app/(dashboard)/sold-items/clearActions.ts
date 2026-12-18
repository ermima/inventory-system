// src/app/(dashboard)/sold-items/clearActions.ts
'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { logActivity } from '@/lib/activity'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_IDS = 5000

/**
 * ADMIN ONLY. Deletes many receipts at once.
 *  - saleIds: list of receipt ids, or null to delete ALL receipts
 *  - restoreStock: add the sold quantities back to inventory
 *
 * The real work (and a second ADMIN check) happens in the Postgres function
 * public.clear_sales, so the whole operation is atomic.
 */
export async function clearSalesAction(input: {
  saleIds: string[] | null
  restoreStock: boolean
}): Promise<{ error?: string; deleted?: number; restored?: number }> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: roleRow } = await supabase
    .from('user_roles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (roleRow?.role !== 'ADMIN') {
    return { error: 'Only an administrator can clear sales.' }
  }

  const { saleIds, restoreStock } = input

  if (saleIds !== null) {
    if (!Array.isArray(saleIds) || saleIds.length === 0) {
      return { error: 'No receipts selected.' }
    }
    if (saleIds.length > MAX_IDS) {
      return { error: `Too many receipts at once (max ${MAX_IDS}). Use "All sales" or a date filter.` }
    }
    if (!saleIds.every((id) => typeof id === 'string' && UUID_RE.test(id))) {
      return { error: 'Invalid receipt id.' }
    }
  }

  const { data, error } = await supabase.rpc('clear_sales', {
    p_sale_ids: saleIds,
    p_restore_stock: !!restoreStock,
  })

  if (error) {
    if (error.message.includes('clear_sales') && error.message.includes('schema cache')) {
      return { error: 'The database function clear_sales is missing. Run 002_clear_sales.sql in Supabase first.' }
    }
    return { error: error.message }
  }

  const result = data as { deleted_sales?: number; restored_items?: number } | null

  logActivity({
    action: 'sale.clear',
    entity: 'sale',
    summary: `Cleared ${result?.deleted_sales ?? 0} sale${result?.deleted_sales === 1 ? '' : 's'} (${restoreStock ? 'stock restored' : 'stock NOT restored'}${saleIds === null ? ', ALL sales' : ''})`,
    details: { deleted: result?.deleted_sales ?? 0, restoredItems: result?.restored_items ?? 0, restoreStock: !!restoreStock, all: saleIds === null },
  })

  revalidatePath('/sold-items')
  revalidatePath('/credit-sales')
  revalidatePath('/shop')
  revalidatePath('/items')
  revalidatePath('/')

  return { deleted: result?.deleted_sales ?? 0, restored: result?.restored_items ?? 0 }
}