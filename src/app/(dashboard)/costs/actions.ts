// src/app/(dashboard)/costs/actions.ts
'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { logActivity } from '@/lib/activity'

export async function addCost(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const newCost = {
    user_id: user.id,
    amount: parseFloat(formData.get('amount') as string),
    reason: formData.get('reason') as string,
  }

  const { error } = await supabase.from('daily_costs').insert([newCost])
  if (error) return { error: error.message }

  logActivity({
    action: 'cost.create',
    entity: 'cost',
    summary: `Logged expense ${newCost.amount} ETB: ${newCost.reason}`,
    details: { amount: newCost.amount, reason: newCost.reason },
  })
  revalidatePath('/costs')
  return { success: true }
}

export async function deleteCost(id: string) {
  const supabase = await createClient()
  const { data: before } = await supabase.from('daily_costs').select('amount, reason').eq('id', id).maybeSingle()
  const { error } = await supabase.from('daily_costs').delete().eq('id', id)
  if (error) return { error: error.message }

  logActivity({
    action: 'cost.delete',
    entity: 'cost',
    entityId: id,
    summary: before ? `Deleted expense ${before.amount} ETB: ${before.reason}` : 'Deleted an expense',
    details: before ?? undefined,
  })
  revalidatePath('/costs')
  return { success: true }
}