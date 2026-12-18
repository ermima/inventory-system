// src/app/(dashboard)/credit-sales/actions.ts
'use server'
import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { round2, type CreditPaymentResult } from './creditHelpers'
import { logActivity } from '@/lib/activity'

export interface RecordPaymentInput {
  saleId: string
  /** The amount the screen showed as owed. The database refuses if it no longer matches
   *  (double click, or someone else already received a payment on this sale). */
  expectedOwed: number
  cashAmount: number
  transferAmount: number
  /** Required when transferAmount > 0. */
  bankAccountId: string | null
}

const isMoney = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0

/**
 * Receive a payment on a credit sale: full or part, in cash, by transfer, or both.
 * The whole job (check, lock, update the sale, write the payment record) happens
 * in ONE database function, record_credit_payment, so it is all-or-nothing.
 */
export async function recordCreditPayment(
  input: RecordPaymentInput,
): Promise<{ error?: string; success?: boolean; result?: CreditPaymentResult }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  // Never trust the browser: re-check the numbers here before touching the database.
  if (!input || typeof input.saleId !== 'string' || input.saleId === '') return { error: 'Missing sale.' }
  if (!isMoney(input.expectedOwed) || !isMoney(input.cashAmount) || !isMoney(input.transferAmount)) {
    return { error: 'Invalid amount.' }
  }
  const cash = round2(input.cashAmount)
  const transfer = round2(input.transferAmount)
  if (cash + transfer <= 0) return { error: 'Enter an amount greater than 0.' }
  if (transfer > 0 && !input.bankAccountId) return { error: 'Select the bank account that received the transfer.' }

  const { data, error } = await supabase.rpc('record_credit_payment', {
    p_sale_id: input.saleId,
    p_expected_owed: round2(input.expectedOwed),
    p_cash: cash,
    p_transfer: transfer,
    p_bank_account_id: transfer > 0 ? input.bankAccountId : null,
  })

  if (error) {
    // P0001 = a message raised on purpose by the function (already written for the user).
    if (error.code === 'P0001') return { error: error.message }
    if (error.code === 'PGRST202' || error.code === '42883') {
      return {
        error:
          'The payment function is not installed in the database yet. Run 01_credit_payments_migration.sql in the Supabase SQL editor.',
      }
    }
    if (error.code === '42501') {
      return { error: 'The database refused this change (permission). Check the row-level security rules on "sales" and "sale_payments".' }
    }
    return { error: `Database error: ${error.message}` }
  }

  if (!data || typeof data !== 'object') return { error: 'Unexpected response from the database.' }

  logActivity({
    action: 'sale.payment',
    entity: 'sale',
    entityId: input.saleId,
    summary: `Received credit payment of ${round2(cash + transfer)} ETB (cash ${cash}, transfer ${transfer})`,
    details: { cash, transfer, bankAccountId: transfer > 0 ? input.bankAccountId : null },
  })
  revalidatePath('/credit-sales')
  revalidatePath('/sold-items')
  return { success: true, result: data as CreditPaymentResult }
}