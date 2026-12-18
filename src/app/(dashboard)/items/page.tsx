// src/app/(dashboard)/items/page.tsx
import { createClient } from '@/utils/supabase/server'
import { getAuthUser } from '@/utils/supabase/auth'
import { redirect } from 'next/navigation'
import ItemsClient from './ItemsClient'
import { InventoryItem, StoreLocation } from '@/types/database'

export const revalidate = 0

export default async function ItemsPage() {
  const supabase = await createClient()

  const user = await getAuthUser(supabase)
  if (!user) redirect('/login')

  // 1. Fetch User Role & Assigned Branch
  const { data: roleData } = await supabase
    .from('user_roles')
    .select('role, store_id, stores(id, name, location)')
    .eq('id', user.id)
    .single()

  const userRole = roleData?.role || 'SELLS'
  const userStoreId = roleData?.store_id
  const assignedStore = roleData?.stores as unknown as StoreLocation | null

  // Security: Sellers shouldn't access the raw inventory management page
  if (userRole === 'SELLS') redirect('/')

  // 2. Prepare Items Query
  let itemsQuery = supabase
    .from('items')
    .select('*, stores(name)')
    .order('created_at', { ascending: false })

  // Security: If MANAGER is assigned to a branch, lock items to their branch
  if (userRole !== 'ADMIN' && userStoreId) {
    itemsQuery = itemsQuery.eq('store_id', userStoreId)
  }

  // 3. Fetch Data in Parallel
  const [
    { data: items, error: itemsError },
    { data: stores, error: storesError }
  ] = await Promise.all([
    itemsQuery,
    supabase.from('stores').select('*').eq('is_active', true).order('name', { ascending: true })
  ])

  if (itemsError || storesError) {
    console.error('Error fetching data:', itemsError || storesError)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Inventory Items</h1>
        <p className="text-sm text-gray-500 mt-1">
          {assignedStore && userRole !== 'ADMIN' 
            ? `Managing inventory for: ${assignedStore.name}`
            : 'Manage your product catalog, pricing, stock, and branch allocations.'}
        </p>
      </div>

      <ItemsClient 
        initialItems={(items as InventoryItem[]) || []} 
        stores={(stores as StoreLocation[]) || []}
        assignedStore={assignedStore}
        userRole={userRole}
      />
    </div>
  )
}