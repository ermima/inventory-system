'use server'
import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { logActivity } from '@/lib/activity'

export async function addCreditor(formData: FormData) {
  const supabase = await createClient()
  const data = {
    supplier_name: formData.get('supplier_name') as string,
    contact_person: formData.get('contact_person') as string,
    phone: formData.get('phone') as string,
    amount_owed: parseFloat(formData.get('amount_owed') as string),
    due_date: formData.get('due_date') as string || null,
  }
  const { error } = await supabase.from('creditors').insert([data])
  if (error) return { error: error.message }
  logActivity({ action: 'creditor.create', entity: 'creditor', summary: `Added creditor ${data.supplier_name} (owed ${data.amount_owed})` })
  revalidatePath('/creditors')
  return { success: true }
}

export async function deleteCreditor(id: string) {
  const supabase = await createClient()
  const { data: before } = await supabase.from('creditors').select('supplier_name, amount_owed').eq('id', id).maybeSingle()
  const { error } = await supabase.from('creditors').delete().eq('id', id)
  if (error) return { error: error.message }
  logActivity({
    action: 'creditor.delete',
    entity: 'creditor',
    entityId: id,
    summary: before ? `Deleted creditor ${before.supplier_name} (owed ${before.amount_owed})` : 'Deleted a creditor',
  })
  revalidatePath('/creditors')
  return { success: true }
}