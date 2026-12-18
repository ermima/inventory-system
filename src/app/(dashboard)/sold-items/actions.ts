// src/app/(dashboard)/sold-items/actions.ts
'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { amountsForMethod } from './paymentUtils'
import { logActivity } from '@/lib/activity'

// 1. DELETE SALE (Restores Inventory Stock Automatically)
export async function deleteSaleAction(saleId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: saleBefore } = await supabase.from('sales').select('total_amount, payment_method').eq('id', saleId).maybeSingle()

  // 1. Fetch the sold items for this sale first so we can restore the stock
  const { data: soldItems, error: fetchError } = await supabase
    .from('sold_items')
    .select('item_id, quantity')
    .eq('sale_id', saleId)

  if (fetchError) return { error: fetchError.message }

  // 2. Loop through items and add their quantities back to inventory items stock
  if (soldItems && soldItems.length > 0) {
    for (const item of soldItems) {
      if (!item.item_id) continue

      const { data: currItem, error: currItemError } = await supabase
        .from('items')
        .select('stock_quantity')
        .eq('id', item.item_id)
        .single()

      if (currItem && !currItemError) {
        const newStock = Number(currItem.stock_quantity) + Number(item.quantity)

        const { error: updateError } = await supabase
          .from('items')
          .update({ stock_quantity: newStock })
          .eq('id', item.item_id)

        if (updateError) {
          return { error: `Failed to restore stock for item: ${updateError.message}` }
        }
      }
    }
  }

  // 3. Delete the sale record (sold_items deletes automatically via ON DELETE CASCADE)
  const { data: deletedData, error: deleteError } = await supabase
    .from('sales')
    .delete()
    .eq('id', saleId)
    .select()

  if (deleteError) return { error: deleteError.message }

  if (!deletedData || deletedData.length === 0) {
    return { error: 'Sale could not be deleted. It may have already been deleted, or RLS policies blocked it.' }
  }

  logActivity({
    action: 'sale.delete',
    entity: 'sale',
    entityId: saleId,
    summary: saleBefore
      ? `Deleted a sale of ${Number(saleBefore.total_amount)} ETB (${saleBefore.payment_method}); stock was restored`
      : 'Deleted a sale; stock was restored',
    details: saleBefore ?? undefined,
  })
  revalidatePath('/sold-items')
  revalidatePath('/shop')
  revalidatePath('/credit-sales')
  return { success: true }
}

// 2. UPDATE SALE STATUS / PAYMENT METHOD
//    Keeps cash_amount / transfer_amount / credit_amount in sync for CASH, TRANSFER and CREDIT.
//    PARTIAL_CREDIT / SPLIT_PAY sales keep their recorded amounts (only method/status change).
export async function updateSaleAction(saleId: string, paymentMethod: string, paymentStatus: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: sale, error: fetchError } = await supabase
    .from('sales')
    .select('total_amount')
    .eq('id', saleId)
    .single()

  if (fetchError || !sale) return { error: fetchError?.message || 'Sale not found' }

  const total = Number(sale.total_amount) || 0

  // NOTE: no updated_at here — the sales table does not have that column
  const update: Record<string, string | number> = {
    payment_method: paymentMethod,
    payment_status: paymentStatus,
    ...(amountsForMethod(paymentMethod, total) ?? {}),
  }

  const { data: updated, error } = await supabase
    .from('sales')
    .update(update)
    .eq('id', saleId)
    .select('id')

  if (error) return { error: error.message }
  if (!updated || updated.length === 0) {
    return { error: 'Sale could not be updated. It may have been deleted, or RLS policies blocked it.' }
  }

  logActivity({
    action: 'sale.update',
    entity: 'sale',
    entityId: saleId,
    summary: `Changed a sale of ${total} ETB to ${paymentMethod} / ${paymentStatus}`,
    details: { paymentMethod, paymentStatus, total },
  })
  revalidatePath('/sold-items')
  revalidatePath('/credit-sales')
  return { success: true }
}