// src/app/(dashboard)/sold-items/page.tsx
import { createClient } from '@/utils/supabase/server'
import { getAuthUser } from '@/utils/supabase/auth'
import { redirect } from 'next/navigation'
import SoldItemsClient from './SoldItemsClient'
import { fetchAllRows } from '@/utils/supabase/fetchAll'

export const revalidate = 0 // Ensure this page always fetches fresh data

export default async function SoldItemsPage() {
  const supabase = await createClient()

  const user = await getAuthUser(supabase)
  if (!user) redirect('/login')

  // Only used to show/hide the "Clear Sales" button.
  // The real ADMIN check is enforced again on the server and in the database.
  const { data: roleData } = await supabase
    .from('user_roles')
    .select('role')
    .eq('id', user.id)
    .single()
  const isAdmin = roleData?.role === 'ADMIN'

  // Fetch from 'sales' directly, joining customers and sold_items
  const { data: sales, error } = await fetchAllRows((from, to) =>
    supabase
      .from('sales')
      .select(`
        id,
        total_amount,
        payment_method,
        payment_status,
        due_date,
        cash_amount,
        transfer_amount,
        credit_amount,
        created_at,
        customers ( id, name, phone ),
        sold_items (
          id,
          quantity,
          price_at_time,
          item_name,
          item_code,
          items ( id, name, code )
        )
      `)
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, to)
  )

  if (error) {
    console.error('Error fetching sales ledger:', error)
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-gray-900">Sales Ledger & Receipts</h1>
        <p className="text-sm text-gray-500 mt-1">View transaction history, payments received, credit owed, and receipt details.</p>
      </div>

      <SoldItemsClient initialData={sales || []} isAdmin={isAdmin} />
    </div>
  )
}