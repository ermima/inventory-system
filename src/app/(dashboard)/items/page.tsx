// src/app/(dashboard)/items/page.tsx
import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import ItemsClient from './ItemsClient'
import { InventoryItem, StoreLocation } from '@/types/database'

export const revalidate = 0

export default async function ItemsPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: roleData } = await supabase.from('user_roles').select('role').eq('id', user.id).single()
  if (roleData?.role === 'SELLS') redirect('/')

  // Fetch Items AND join the Store name so we can display it in the table
  const { data: items, error: itemsError } = await supabase
    .from('items')
    .select('*, stores(name)')
    .order('created_at', { ascending: false })

  // Fetch all active stores to populate the dropdown in the Add Modal
  const { data: stores, error: storesError } = await supabase
    .from('stores')
    .select('*')
    .eq('is_active', true)
    .order('name', { ascending: true })

  if (itemsError || storesError) {
    console.error('Error fetching items or stores:', itemsError || storesError)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Inventory Items</h1>
        <p className="text-sm text-gray-500 mt-1">Manage your product catalog, pricing, stock, and branch allocations.</p>
      </div>

      <ItemsClient 
        initialItems={(items as InventoryItem[]) || []} 
        stores={(stores as StoreLocation[]) || []}
      />
    </div>
  )
}