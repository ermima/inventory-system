import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import CreditSalesClient from './CreditSalesClient'

export const revalidate = 0

export default async function CreditSalesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Fetch sales where payment method was CREDIT
  const { data: creditSales } = await supabase
    .from('sales')
    .select('id, total_amount, created_at, due_date, payment_status, customers(name)')
    .eq('payment_method', 'CREDIT')
    .order('created_at', { ascending: false })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Customer Credit Sales</h1>
        <p className="text-sm text-gray-500 mt-1">Manage unpaid purchases and mark customer debts as settled.</p>
      </div>
      <CreditSalesClient initialSales={creditSales || []} />
    </div>
  )
}