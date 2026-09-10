'use server'
import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

export async function addBankAccount(formData: FormData) {
  const supabase = await createClient()
  const data = {
    bank_name: formData.get('bank_name') as string,
    account_name: formData.get('account_name') as string,
    account_number: formData.get('account_number') as string,
    branch: formData.get('branch') as string,
    currency: formData.get('currency') as string || 'ETB',
  }
  const { error } = await supabase.from('bank_accounts').insert([data])
  if (error) return { error: error.message }
  revalidatePath('/bank')
  return { success: true }
}

export async function deleteBankAccount(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('bank_accounts').delete().eq('id', id)
  if (error) return { error: error.message }
  revalidatePath('/bank')
  return { success: true }
}