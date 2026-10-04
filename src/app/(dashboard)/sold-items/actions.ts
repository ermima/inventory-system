// src/app/(dashboard)/sold-items/actions.ts
'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

// 1. DELETE SALE (Restores Inventory Stock Automatically)
export async function deleteSaleAction(saleId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  // 1. Fetch the sold items for this sale first so we can restore the stock
  const { data: soldItems, error: fetchError } = await supabase
    .from('sold_items')
    .select('item_id, quantity')
    .eq('sale_id', saleId)

  if (fetchError) return { error: fetchError.message }

  // 2. Loop through items and add their quantities back to inventory items stock
  if (soldItems && soldItems.length > 0) {
    for (const item of soldItems) {
      if (!item.item_id) continue; // Skip if item_id is missing

      const { data: currItem, error: currItemError } = await supabase
        .from('items')
        .select('stock_quantity')
        .eq('id', item.item_id)
        .single()

      if (currItem && !currItemError) {
        const newStock = Number(currItem.stock_quantity) + Number(item.quantity)
        
        const { error: updateError } = await supabase
          .from('items')
          .update({ stock_quantity: newStock }) // REMOVED updated_at to prevent schema cache errors
          .eq('id', item.item_id)
          
        if (updateError) {
          return { error: `Failed to restore stock for item: ${updateError.message}` }
        }
      }
    }
  }

  // 3. Delete the sale record (sold_items deletes automatically via ON DELETE CASCADE)
  // Added .select() to enforce checking if the row was actually deleted
  const { data: deletedData, error: deleteError } = await supabase
    .from('sales')
    .delete()
    .eq('id', saleId)
    .select() 

  if (deleteError) return { error: deleteError.message }
  
  if (!deletedData || deletedData.length === 0) {
    return { error: 'Sale could not be deleted. It may have already been deleted, or RLS policies blocked it.' }
  }

  revalidatePath('/sold-items')
  revalidatePath('/shop')
  return { success: true }
}


// 2. UPDATE SALE STATUS / PAYMENT METHOD
export async function updateSaleAction(saleId: string, paymentMethod: string, paymentStatus: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { error } = await supabase
    .from('sales')
    .update({ 
      payment_method: paymentMethod, 
      payment_status: paymentStatus
      // REMOVED updated_at because it causes the "Could not find the 'updated_at' column" error
    })
    .eq('id', saleId)

  if (error) return { error: error.message }

  revalidatePath('/sold-items')
  return { success: true }
}