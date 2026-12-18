// src/app/(dashboard)/credit-sales/page.tsx
import { createClient } from '@/utils/supabase/server'
import { getAuthUser } from '@/utils/supabase/auth'
import { redirect } from 'next/navigation'
import { fetchAllRows } from '@/utils/supabase/fetchAll'
import CreditSalesClient from './CreditSalesClient'
import {
  CREDIT_SALE_COLUMNS,
  CREDIT_SALES_FILTER,
  normalizeSales,
  type BankOption,
} from './creditHelpers'

export const revalidate = 0

export default async function CreditSalesPage() {
  const supabase = await createClient()
  const user = await getAuthUser(supabase)
  if (!user) redirect('/login')

  // Every sale with a credit part: fully on credit, partly paid (mixed), or any
  // sale still unpaid. Not only payment_method = 'CREDIT'. Banks are needed so a
  // customer's transfer can be recorded against the account that received it.
  const [salesRes, banksRes] = await Promise.all([
    fetchAllRows((from, to) =>
      supabase
        .from('sales')
        .select(CREDIT_SALE_COLUMNS)
        .or(CREDIT_SALES_FILTER)
        .order('created_at', { ascending: false })
        .order('id')
        .range(from, to)
    ),
    supabase.from('bank_accounts').select('id, bank_name').order('bank_name'),
  ])

  const error = salesRes.error
  const banksError = banksRes.error

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Customer Credit Sales</h1>
        <p className="text-sm text-gray-500 mt-1">
          Sales bought fully or partly on credit. Record each payment when the customer pays: all of it or
          part of it, in cash, by transfer, or both.
        </p>
      </div>

      {error && (
        <div role="alert" className="bg-red-50 border border-red-100 text-red-700 text-sm rounded-lg p-3">
          Could not load credit sales: {error.message}
        </div>
      )}

      {banksError && (
        <div role="alert" className="bg-amber-50 border border-amber-100 text-amber-800 text-sm rounded-lg p-3">
          Could not load bank accounts, so transfer payments cannot be recorded right now: {banksError.message}
        </div>
      )}

      <CreditSalesClient
        initialSales={normalizeSales(salesRes.data)}
        bankAccounts={(banksRes.data ?? []) as BankOption[]}
      />
    </div>
  )
}