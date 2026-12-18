// src/app/(dashboard)/shop/actions.ts
'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { logActivity } from '@/lib/activity'

const VALID_METHODS = ['CASH', 'TRANSFER', 'CREDIT', 'PARTIAL_CREDIT', 'SPLIT_PAY', 'MIXED']

// Methods where part (or all) of the sale stays unpaid and must show up in creditor tracking
const CREDIT_METHODS = ['CREDIT', 'PARTIAL_CREDIT', 'MIXED']

const round2 = (n: number) => Math.round(n * 100) / 100

export async function processCheckoutAction(
  totalAmount: number,
  cartItems: any[],
  paymentMethod: string,
  bankAccountId: string | null,
  customerId: string,
  dueDate: string | null,
  paymentDetails: {
    cashAmount: number;
    transferAmount: number;
    creditAmount: number;
  }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  /* ----------------------------- server-side checks ----------------------------- */

  if (!VALID_METHODS.includes(paymentMethod)) return { error: 'Invalid payment method.' }

  const { cashAmount, transferAmount, creditAmount } = paymentDetails

  if (cashAmount < 0 || transferAmount < 0 || creditAmount < 0)
    return { error: 'Payment amounts cannot be negative.' }

  // The three portions must always add up to the sale total
  if (Math.abs(round2(cashAmount + transferAmount + creditAmount) - round2(totalAmount)) > 0.01)
    return { error: 'Payment breakdown does not match the sale total.' }

  if (transferAmount > 0 && !bankAccountId)
    return { error: 'A bank account is required for the transfer portion.' }

  if (creditAmount > 0 && !dueDate)
    return { error: 'A due date is required for the credit portion.' }

  if (paymentMethod === 'MIXED' && (cashAmount <= 0 || transferAmount <= 0 || creditAmount <= 0))
    return { error: 'Mixed payment needs a Cash, a Transfer and a Credit portion.' }

  /* ---------------------------------- checkout ---------------------------------- */

  // An item can be archived while a POS tab is still open with it in the cart.
  // Refuse to sell archived items. If this check itself fails we do NOT block the
  // sale (the list is already filtered); we only log it.
  const cartItemIds = cartItems.map(item => item.product?.id).filter(Boolean)
  if (cartItemIds.length > 0) {
    const { data: archivedInCart, error: archivedCheckError } = await supabase
      .from('items')
      .select('name')
      .in('id', cartItemIds)
      .eq('is_active', false)

    if (archivedCheckError) {
      console.error('Archived-item check failed:', archivedCheckError.message)
    } else if (archivedInCart && archivedInCart.length > 0) {
      const names = archivedInCart.map(row => row.name).join(', ')
      return { error: `These items are archived and cannot be sold: ${names}. Remove them from the cart and refresh the page.` }
    }
  }

  // Guarantee that quantity is safely mapped to a Float/Decimal for processing
  const formattedItems = cartItems.map(item => ({
    item_id: item.product.id,
    quantity: parseFloat(Number(item.quantity).toFixed(3)) || 0,
    price: item.customPrice
  }))

  // If any portion is credit, mark it as UNPAID so it shows up in creditor tracking
  const paymentStatus = CREDIT_METHODS.includes(paymentMethod) ? 'UNPAID' : 'PAID'

  const { data, error } = await supabase.rpc('process_checkout_v2', {
    sale_user_id: user.id,
    sale_total: totalAmount,
    cart_items: formattedItems,
    p_payment_method: paymentMethod,
    p_bank_account_id: bankAccountId || null,
    p_customer_id: customerId,
    p_payment_status: paymentStatus,
    p_due_date: dueDate || null,
    p_cash_amount: cashAmount,
    p_transfer_amount: transferAmount,
    p_credit_amount: creditAmount
  })

  if (error) return { error: error.message }

  logActivity({
    action: 'sale.checkout',
    entity: 'sale',
    entityId: typeof data === 'string' ? data : undefined,
    summary: `Sale of ${round2(totalAmount)} ETB (${paymentMethod}, ${formattedItems.length} item${formattedItems.length === 1 ? '' : 's'})`,
    details: {
      total: totalAmount,
      method: paymentMethod,
      cash: cashAmount,
      transfer: transferAmount,
      credit: creditAmount,
      customerId,
      items: cartItems.slice(0, 40).map(item => ({ name: item.product?.name, qty: Number(item.quantity), price: item.customPrice })),
    },
  })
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

  logActivity({
    action: 'customer.create',
    entity: 'customer',
    entityId: data?.id,
    summary: `Added customer ${newCustomer.name} (from the shop)`,
  })
  revalidatePath('/shop')
  revalidatePath('/customers')
  return { success: true, customer: data }
}