// src/app/(dashboard)/customers/page.tsx
import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import CustomersClient from './CustomersClient'
import { Customer } from '@/types/database'

export const revalidate = 0

export default async function CustomersPage() {
  const supabase = await createClient()

  // 1. Authenticate user
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // 2. Get User Role (to control UI permissions like Delete)
  let userRole = 'SELLS'
  const { data: roleData } = await supabase
    .from('user_roles')
    .select('role')
    .eq('id', user.id)
    .single()
    
  if (roleData) {
    userRole = roleData.role
  }

  // 3. Fetch Customers
  const { data: customers, error } = await supabase
    .from('customers')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching customers:', error)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Customers Database</h1>
        <p className="text-sm text-gray-500 mt-1">Manage your clients, contact information, and CRM data.</p>
      </div>

      <CustomersClient 
        initialCustomers={(customers as Customer[]) || []} 
        userRole={userRole}
      />
    </div>
  )
}