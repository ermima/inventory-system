// src/app/(dashboard)/sold-items/page.tsx
import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import SoldItemsClient from './SoldItemsClient'
import { SoldItemRecord } from '@/types/database'

export const revalidate = 0 // Ensure this page always fetches fresh data

export default async function SoldItemsPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Fetch sold items, joining with items table (for name/code) and sales table (for date)
  const { data: soldItems, error } = await supabase
    .from('sold_items')
    .select(`
      id,
      sale_id,
      quantity,
      price_at_time,
      created_at,
      items ( name, code ),
      sales ( created_at )
    `)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching sold items:', error)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Sold Items Ledger</h1>
        <p className="text-sm text-gray-500 mt-1">View a complete history of all items sold.</p>
      </div>

      <SoldItemsClient initialData={(soldItems as unknown as SoldItemRecord[]) || []} />
    </div>
  )
}