// src/app/(dashboard)/credit-sales/actions.ts
'use server'
import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { CREDIT_SALE_COLUMNS, normalizeSales, owedAmount, settlementPatch } from './creditHelpers'

export async function markSaleAsPaid(saleId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: rows, error: fetchError } = await supabase
    .from('sales')
    .select(CREDIT_SALE_COLUMNS)
    .eq('id', saleId)
    .limit(1)

  if (fetchError) return { error: fetchError.message }
  const sale = normalizeSales(rows)[0]
  if (!sale) return { error: 'Sale not found. It may have been deleted.' }
  if ((sale.payment_status ?? '').toUpperCase() !== 'UNPAID') {
    return { error: 'This sale is already settled.' }
  }

  const patch = settlementPatch(sale)

  // Only update a sale that is STILL unpaid, so a double click or two people
  // settling the same sale can never add the cash twice.
  const { data: updated, error } = await supabase
    .from('sales')
    .update(patch)
    .eq('id', saleId)
    .eq('payment_status', 'UNPAID')
    .select('id')

  if (error) return { error: error.message }
  if (!updated || updated.length === 0) {
    return { error: 'The sale could not be updated. It may already be settled, or you may not have permission.' }
  }

  revalidatePath('/credit-sales')
  revalidatePath('/sold-items')
  return { success: true, settled: owedAmount(sale) }
}