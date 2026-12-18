// src/app/(dashboard)/store/page.tsx
import { createClient } from '@/utils/supabase/server'
import { getAuthUser } from '@/utils/supabase/auth'
import { redirect } from 'next/navigation'
import StoreClient from './StoreClient'
import { StoreLocation } from '@/types/database'

export const revalidate = 0

export default async function StorePage() {
  const supabase = await createClient()

  const user = await getAuthUser(supabase)
  if (!user) redirect('/login')

  let userRole = 'SELLS'
  const { data: roleData } = await supabase
    .from('user_roles')
    .select('role')
    .eq('id', user.id)
    .single()
    
  if (roleData) {
    userRole = roleData.role
  }

  const { data: stores, error } = await supabase
    .from('stores')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching stores:', error)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Store Branches & Warehouses</h1>
        <p className="text-sm text-gray-500 mt-1">Manage physical locations, warehouses, and branch managers.</p>
      </div>

      <StoreClient 
        initialStores={(stores as StoreLocation[]) || []} 
        userRole={userRole}
      />
    </div>
  )
}