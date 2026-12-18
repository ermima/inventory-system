// src/app/(dashboard)/page.tsx
import { createClient } from '@/utils/supabase/server'
import { getAuthUser } from '@/utils/supabase/auth'
import { redirect } from 'next/navigation'
import { Plus } from 'lucide-react'
import Link from 'next/link'
import DashboardClient from '@/components/dashboard/DashboardClient'
import { fetchAllRows } from '@/utils/supabase/fetchAll'

export const revalidate = 0

export default async function Home() {
  const supabase = await createClient()

  // 1. የገባውን ተጠቃሚ ማረጋገጥ
  const user = await getAuthUser(supabase)
  if (!user) redirect('/login')

  // 2. የተጠቃሚውን ሚና (Role) እና የተመደበበትን ቅርንጫፍ (store_id) ማምጣት
  const { data: roleData } = await supabase
    .from('user_roles')
    .select('role, store_id, stores(id, name, location)')
    .eq('id', user.id)
    .single()

  const currentUserRole = roleData?.role || 'SELLS'
  const currentStoreId = roleData?.store_id || null
  const assignedStoreName = (roleData?.stores as any)?.name || null

  // 3. ሁሉንም አስፈላጊ የስራ መረጃዎች በትይዩ ማምጣት
  const [
    { data: sales },
    { data: soldItems },
    { data: dailyCosts },
    { data: stores },
    { data: items },
    { data: bankAccounts },
    { data: userRoles },
  ] = await Promise.all([
    // Read ALL rows (Supabase returns only ~1000 per request, which made the
    // totals too small once there were more sold lines than that).
    fetchAllRows((from, to) =>
      supabase
        .from('sales')
        .select('id, user_id, total_amount, payment_method, bank_account_id, customer_id, created_at, sold_items(item_id, quantity, price_at_time)')
        .order('created_at', { ascending: false })
        .order('id')
        .range(from, to)
    ),

    fetchAllRows((from, to) =>
      supabase
        .from('sold_items')
        .select('id, sale_id, item_id, quantity, price_at_time, created_at, item_cost_price, item_store_id')
        .order('id')
        .range(from, to)
    ),

    fetchAllRows((from, to) =>
      supabase
        .from('daily_costs')
        .select('id, user_id, amount, reason, created_at')
        .order('id')
        .range(from, to)
    ),

    supabase
      .from('stores')
      .select('id, name, location')
      .eq('is_active', true),

    supabase
      .from('items')
      .select('id, code, name, cost_price, price, store_id'),

    supabase
      .from('bank_accounts')
      .select('id, bank_name, account_number'),

    supabase
      .from('user_roles')
      .select('id, store_id, role'),
  ])

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* ራስጌ */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 tracking-tight">
            የስራ አስፈፃሚ ዳሽቦርድ
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            {assignedStoreName && currentUserRole !== 'ADMIN'
              ? `የቅርንጫፍ አፈጻጸም ሪፖርት፦ ${assignedStoreName}`
              : 'የፋይናንስ መረጃ፣ የቅርንጫፍ አፈጻጸምና የተጣራ ትርፍ ትንተና።'}
          </p>
        </div>
        <Link
          href="/items"
          className="w-full sm:w-auto bg-brand hover:bg-brand-hover text-white px-5 py-2.5 rounded-lg font-bold transition-all shadow-sm hover:shadow-md active:scale-95 flex items-center justify-center text-sm"
        >
          <Plus className="w-5 h-5 mr-1.5" /> አዲስ ዕቃ ጨምር
        </Link>
      </div>

      {/* ተግባቢ የመቆጣጠሪያ ማዕከል */}
      <DashboardClient
        sales={sales || []}
        soldItems={soldItems || []}
        dailyCosts={dailyCosts || []}
        stores={stores || []}
        items={items || []}
        bankAccounts={bankAccounts || []}
        userRoles={userRoles || []}
        currentUserRole={currentUserRole}
        currentStoreId={currentStoreId}
        assignedStoreName={assignedStoreName}
      />
    </div>
  )
}