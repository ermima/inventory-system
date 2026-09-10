// src/app/(dashboard)/items/page.tsx
import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import ItemsClient from './ItemsClient'
import { InventoryItem } from '@/types/database'

export default async function ItemsPage() {
  const supabase = await createClient()

  // 1. Get current user
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // 2. Security Check: Only ADMIN or MANAGER can access this route
  const { data: roleData } = await supabase
    .from('user_roles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (roleData?.role === 'SELLS') {
    // If a salesperson tries to visit /items directly via URL, kick them to dashboard
    redirect('/')
  }

  // 3. Fetch Items from database, ordered by newest first
  const { data: items, error } = await supabase
    .from('items')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching items:', error)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Inventory Items</h1>
        <p className="text-sm text-gray-500 mt-1">Manage your product catalog, pricing, and stock.</p>
      </div>

      {/* Pass the data to our interactive Client Component */}
      <ItemsClient initialItems={(items as InventoryItem[]) || []} />
    </div>
  )
}