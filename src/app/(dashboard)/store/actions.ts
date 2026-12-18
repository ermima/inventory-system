// src/app/(dashboard)/store/actions.ts
'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { logActivity } from '@/lib/activity'

export async function addStore(formData: FormData) {
  const supabase = await createClient()
  
  const newStore = {
    name: formData.get('name') as string,
    location: formData.get('location') as string,
    manager_name: formData.get('manager_name') as string,
    phone: formData.get('phone') as string,
    is_active: formData.get('is_active') === 'on',
  }

  const { error } = await supabase.from('stores').insert([newStore])

  if (error) {
    return { error: error.message }
  }

  logActivity({ action: 'store.create', entity: 'store', summary: `Added store ${newStore.name}`, details: { location: newStore.location } })
  revalidatePath('/store')
  return { success: true }
}

export async function deleteStore(id: string) {
  const supabase = await createClient()
  
  const { data: before } = await supabase.from('stores').select('name').eq('id', id).maybeSingle()
  const { error } = await supabase.from('stores').delete().eq('id', id)
  
  if (error) {
    return { error: error.message }
  }

  logActivity({ action: 'store.delete', entity: 'store', entityId: id, summary: `Deleted store ${before?.name ?? ''}`.trim() })
  revalidatePath('/store')
  return { success: true }
}