// src/app/(dashboard)/customers/actions.ts
'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

export async function addCustomer(formData: FormData) {
  const supabase = await createClient()
  
  const newCustomer = {
    name: formData.get('name') as string,
    phone: formData.get('phone') as string,
    email: formData.get('email') as string,
    address: formData.get('address') as string,
  }

  const { error } = await supabase.from('customers').insert([newCustomer])

  if (error) {
    return { error: error.message }
  }

  revalidatePath('/customers')
  return { success: true }
}

export async function deleteCustomer(id: string) {
  const supabase = await createClient()
  
  const { error } = await supabase.from('customers').delete().eq('id', id)
  
  if (error) {
    return { error: error.message }
  }

  revalidatePath('/customers')
  return { success: true }
}