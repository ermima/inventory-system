'use server'
import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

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
  revalidatePath('/creditors')
  return { success: true }
}

export async function deleteCreditor(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('creditors').delete().eq('id', id)
  if (error) return { error: error.message }
  revalidatePath('/creditors')
  return { success: true }
}