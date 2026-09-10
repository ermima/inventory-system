// src/app/(dashboard)/shop/page.tsx
import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import ShopClient from './ShopClient'
import { InventoryItem } from '@/types/database'

export default async function ShopPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Fetch all items from inventory to display in the shop
  const { data: items, error } = await supabase
    .from('items')
    .select('*')
    .order('name', { ascending: true })

  if (error) {
    console.error('Error fetching inventory for shop:', error)
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Point of Sale (POS)</h1>
        <p className="text-sm text-gray-500">Select items to add to the cart and process sells.</p>
      </div>

      <ShopClient inventory={(items as InventoryItem[]) || []} />
    </div>
  )
}