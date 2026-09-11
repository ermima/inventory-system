// src/app/(dashboard)/shop/page.tsx
import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import ShopClient from './ShopClient'
import { InventoryItem, Customer, BankAccount, StoreLocation } from '@/types/database'

export const revalidate = 0

export default async function ShopPage() {
  const supabase = await createClient()

  // 1. Authenticate User
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // 2. Fetch User Profile, Role, and Assigned Branch
  const { data: roleData } = await supabase
    .from('user_roles')
    .select('role, store_id, stores(id, name, location)')
    .eq('id', user.id)
    .single()

  const userRole = roleData?.role || 'SELLS'
  const userStoreId = roleData?.store_id
  const assignedStore = roleData?.stores as unknown as StoreLocation | null

  // 3. Prepare Items Query (Strict branch isolation for non-admins)
  let itemsQuery = supabase
    .from('items')
    .select('*, stores(name)')
    .order('name', { ascending: true })

  // If user is SELLS or MANAGER with an assigned branch, lock items to their branch!
  if (userRole !== 'ADMIN' && userStoreId) {
    itemsQuery = itemsQuery.eq('store_id', userStoreId)
  }

  // 4. Fetch Inventory, Customers, Banks, and All Stores in parallel
  const [
    { data: items },
    { data: customers },
    { data: bankAccounts },
    { data: allStores }
  ] = await Promise.all([
    itemsQuery,
    supabase.from('customers').select('*').order('name', { ascending: true }),
    supabase.from('bank_accounts').select('*').order('bank_name', { ascending: true }),
    supabase.from('stores').select('*').eq('is_active', true).order('name', { ascending: true })
  ])

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Point of Sale (POS)</h1>
          <p className="text-sm text-gray-500">
            {assignedStore && userRole !== 'ADMIN'
              ? `Selling from: ${assignedStore.name} (${assignedStore.location})`
              : 'Select items, assign customer, and complete checkout.'}
          </p>
        </div>
      </div>

      <ShopClient 
        inventory={(items as InventoryItem[]) || []} 
        customers={(customers as Customer[]) || []}
        bankAccounts={(bankAccounts as BankAccount[]) || []}
        stores={(allStores as StoreLocation[]) || []}
        assignedStore={assignedStore}
        userRole={userRole}
      />
    </div>
  )
}