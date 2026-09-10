// src/app/(dashboard)/shop/actions.ts
'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

export async function processCheckoutAction(totalAmount: number, cartItems: any[]) {
  const supabase = await createClient()
  
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  // Format cart items for our SQL RPC function
  const formattedItems = cartItems.map(item => ({
    item_id: item.product.id,
    quantity: item.quantity,
    price: item.product.price
  }))

  // Call our enterprise transaction function
  const { data, error } = await supabase.rpc('process_checkout', {
    sale_user_id: user.id,
    sale_total: totalAmount,
    cart_items: formattedItems
  })

  if (error) {
    return { error: error.message }
  }

  // Refresh all necessary pages so stock numbers update instantly!
  revalidatePath('/shop')
  revalidatePath('/items')
  revalidatePath('/')
  
  return { success: true, saleId: data }
}