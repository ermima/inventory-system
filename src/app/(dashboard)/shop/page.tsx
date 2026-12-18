// src/app/(dashboard)/shop/page.tsx
import { createClient } from '@/utils/supabase/server'
import { getAuthUser } from '@/utils/supabase/auth'
import { redirect } from 'next/navigation'
import ShopClient from './ShopClient'
import { InventoryItem, Customer, BankAccount, StoreLocation } from '@/types/database'

export const revalidate = 0

export default async function ShopPage() {
  const supabase = await createClient()

  const user = await getAuthUser(supabase)
  if (!user) redirect('/login')

  const { data: roleData } = await supabase
    .from('user_roles')
    .select('role, store_id, stores(id, name, location)')
    .eq('id', user.id)
    .single()

  const userRole = roleData?.role || 'SELLS'
  const userStoreId = roleData?.store_id
  const assignedStore = roleData?.stores as unknown as StoreLocation | null

  // Ensure query respects Branch assignment for non-admins.
  // Archived items (is_active = false) must never be sold. Older rows may have
  // is_active = NULL, and they count as active, so we keep NULL and true.
  let itemsQuery = supabase
    .from('items')
    .select('*, stores(name)')
    .or('is_active.is.null,is_active.eq.true')
    .order('name', { ascending: true })
  if (userRole !== 'ADMIN' && userStoreId) {
    itemsQuery = itemsQuery.eq('store_id', userStoreId)
  }

  const [
    { data: items },
    { data: customers },
    { data: bankAccounts },
    { data: allStores },
  ] = await Promise.all([
    itemsQuery,
    supabase.from('customers').select('*').order('name', { ascending: true }),
    supabase.from('bank_accounts').select('*').order('bank_name', { ascending: true }),
    supabase.from('stores').select('*').eq('is_active', true).order('name', { ascending: true }),
  ])

  return (
    <div className="space-y-3 sm:space-y-4">
      <header className="flex flex-col gap-0.5 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-gray-900 sm:text-2xl">Point of Sale</h1>
          <p className="truncate text-xs text-gray-500 sm:text-sm">
            {assignedStore && userRole !== 'ADMIN'
              ? `Selling from: ${assignedStore.name} (${assignedStore.location})`
              : 'Select items, assign a customer, and complete checkout.'}
          </p>
        </div>
      </header>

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