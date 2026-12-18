'use server'
import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { logActivity } from '@/lib/activity'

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
  logActivity({ action: 'bank.create', entity: 'bank', summary: `Added bank account ${data.bank_name} (${data.account_name})` })
  revalidatePath('/bank')
  return { success: true }
}

export async function deleteBankAccount(id: string) {
  const supabase = await createClient()
  const { data: before } = await supabase.from('bank_accounts').select('bank_name, account_name').eq('id', id).maybeSingle()
  const { error } = await supabase.from('bank_accounts').delete().eq('id', id)
  if (error) return { error: error.message }
  logActivity({
    action: 'bank.delete',
    entity: 'bank',
    entityId: id,
    summary: before ? `Deleted bank account ${before.bank_name} (${before.account_name})` : 'Deleted a bank account',
  })
  revalidatePath('/bank')
  return { success: true }
}