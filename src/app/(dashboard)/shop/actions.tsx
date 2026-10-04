// src/app/(dashboard)/shop/actions.ts
'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

export async function processCheckoutAction(
  totalAmount: number, 
  cartItems: any[],
  paymentMethod: string,
  bankAccountId: string | null,
  customerId: string,
  dueDate: string | null
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  // Guarantee that quantity is safely mapped to a Float/Decimal for processing
  const formattedItems = cartItems.map(item => ({
    item_id: item.product.id,
    quantity: parseFloat(Number(item.quantity).toFixed(3)) || 0, // Fallback to 0 if something went wrong
    price: item.customPrice 
  }))

  const paymentStatus = paymentMethod === 'CREDIT' ? 'UNPAID' : 'PAID'

  const { data, error } = await supabase.rpc('process_checkout', {
    sale_user_id: user.id,
    sale_total: totalAmount,
    cart_items: formattedItems,
    p_payment_method: paymentMethod,
    p_bank_account_id: bankAccountId || null,
    p_customer_id: customerId,
    p_payment_status: paymentStatus,
    p_due_date: dueDate || null
  })

  if (error) return { error: error.message }

  revalidatePath('/shop')
  revalidatePath('/credit-sales')
  return { success: true, saleId: data }
}

export async function quickAddCustomerAction(formData: FormData) {
  const supabase = await createClient()
  const newCustomer = {
    name: formData.get('name') as string,
    phone: formData.get('phone') as string,
    email: formData.get('email') as string,
    address: formData.get('address') as string,
  }
  const { data, error } = await supabase.from('customers').insert([newCustomer]).select().single()
  if (error) return { error: error.message }
  
  revalidatePath('/shop')
  revalidatePath('/customers')
  return { success: true, customer: data }
}