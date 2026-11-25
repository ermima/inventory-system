// src/app/(dashboard)/costs/actions.ts
'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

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

  revalidatePath('/costs')
  return { success: true }
}

export async function deleteCost(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('daily_costs').delete().eq('id', id)
  if (error) return { error: error.message }

  revalidatePath('/costs')
  return { success: true }
}