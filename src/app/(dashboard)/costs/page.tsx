// src/app/(dashboard)/costs/page.tsx
import { createClient } from '@/utils/supabase/server'
import { getAuthUser } from '@/utils/supabase/auth'
import { redirect } from 'next/navigation'
import CostsClient from './CostsClient'

export const revalidate = 0

export default async function CostsPage() {
  const supabase = await createClient()
  const user = await getAuthUser(supabase)
  if (!user) redirect('/login')

  const { data: roleData } = await supabase.from('user_roles').select('role').eq('id', user.id).single()
  const isAdmin = roleData?.role === 'ADMIN' || roleData?.role === 'MANAGER'

  // Fetch costs (RLS will automatically filter for SELLS, and show all for ADMIN)
  const { data: costs } = await supabase.from('daily_costs').select('*').order('created_at', { ascending: false })

  // If Admin, map user emails for display
  let mappedCosts = costs || []
  if (isAdmin) {
    const { data: usersList } = await supabase.from('admin_user_list').select('id, email')
    mappedCosts = mappedCosts.map(cost => ({
      ...cost,
      user_email: usersList?.find(u => u.id === cost.user_id)?.email
    }))
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Daily Expenses</h1>
        <p className="text-sm text-gray-500 mt-1">Track daily transport, food, and operational costs.</p>
      </div>
      <CostsClient initialCosts={mappedCosts} isAdmin={isAdmin} />
    </div>
  )
}