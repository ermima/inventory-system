// src/app/(dashboard)/items/actions.ts
'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

export async function addItem(formData: FormData) {
  const supabase = await createClient()
  
  const newItem = {
    code: formData.get('code') as string,
    name: formData.get('name') as string,
    type: formData.get('type') as string,
    unit: formData.get('unit') as string,
    cost_price: parseFloat(formData.get('cost_price') as string),
    price: parseFloat(formData.get('price') as string),
    stock_quantity: parseFloat(formData.get('stock_quantity') as string), // CHANGED TO parseFloat
    store_id: formData.get('store_id') as string,
  }

  const { error } = await supabase.from('items').insert([newItem])

  if (error) {
    return { error: error.message }
  }

  revalidatePath('/items')
  return { success: true }
}

export async function deleteItem(id: string) {
  const supabase = await createClient()
  
  const { error } = await supabase.from('items').delete().eq('id', id)
  
  if (error) return { error: error.message }

  revalidatePath('/items')
  return { success: true }
}