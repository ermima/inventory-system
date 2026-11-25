// src/app/(dashboard)/credit-sales/page.tsx
import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import CreditSalesClient from './CreditSalesClient'
import { CREDIT_SALE_COLUMNS, CREDIT_SALES_FILTER, normalizeSales } from './creditHelpers'

export const revalidate = 0

export default async function CreditSalesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Every sale with a credit part: fully on credit, partly paid (mixed), or any
  // sale still unpaid. Not only payment_method = 'CREDIT'.
  const { data: creditSales, error } = await supabase
    .from('sales')
    .select(CREDIT_SALE_COLUMNS)
    .or(CREDIT_SALES_FILTER)
    .order('created_at', { ascending: false })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Customer Credit Sales</h1>
        <p className="text-sm text-gray-500 mt-1">
          Sales bought fully or partly on credit. Mark a debt as settled when the customer pays.
        </p>
      </div>

      {error && (
        <div role="alert" className="bg-red-50 border border-red-100 text-red-700 text-sm rounded-lg p-3">
          Could not load credit sales: {error.message}
        </div>
      )}

      <CreditSalesClient initialSales={normalizeSales(creditSales)} />
    </div>
  )
}