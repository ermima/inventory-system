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

  // Only update a sale that is STILL in the state we just read (same stored
  // payment_status value), so a double click or two people settling the same sale
  // can never add the cash twice.
  const { data: updated, error } = await supabase
    .from('sales')
    .update(patch)
    .eq('id', saleId)
    .eq('payment_status', sale.payment_status as string)
    .select('id')

  if (error) return { error: `Database error: ${error.message}` }

  if (!updated || updated.length === 0) {
    // Nothing changed and no error. Find out why instead of guessing.
    const { data: again } = await supabase.from('sales').select('payment_status').eq('id', saleId).limit(1)
    const nowStatus = ((again?.[0] as { payment_status?: string } | undefined)?.payment_status ?? '').toUpperCase()
    if (again && again.length > 0 && nowStatus !== 'UNPAID') {
      return { error: 'This sale was just settled by someone else. Refresh the page.' }
    }
    return {
      error:
        'The database refused the update (no row was changed). This is almost always a row-level security rule on the "sales" table that does not allow UPDATE for your role. Run check_sales_policies.sql in Supabase and send me the result.',
    }
  }

  revalidatePath('/credit-sales')
  revalidatePath('/sold-items')
  return { success: true, settled: owedAmount(sale) }
}