'use server'
import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

export async function markSaleAsPaid(saleId: string) {
  const supabase = await createClient()
  const { error } = await supabase
    .from('sales')
    .update({ payment_status: 'PAID', payment_method: 'CASH' }) // Defaults to Cash upon settlement
    .eq('id', saleId)

  if (error) return { error: error.message }
  revalidatePath('/credit-sales')
  return { success: true }
}