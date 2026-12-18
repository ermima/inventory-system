// src/app/(dashboard)/users/page.tsx
import { createClient } from '@/utils/supabase/server'
import { getAuthUser } from '@/utils/supabase/auth'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { redirect } from 'next/navigation'
import UsersClient from './UsersClient'
import { UserRole, StoreLocation } from '@/types/database'

export const revalidate = 0

export default async function UsersPage() {
  const supabase = await createClient()

  const user = await getAuthUser(supabase)
  if (!user) redirect('/login')

  const { data: roleData } = await supabase.from('user_roles').select('role').eq('id', user.id).single()
  if (roleData?.role !== 'ADMIN') redirect('/')

  // Admin Client
  const supabaseAdmin = createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  // Fetch Auth Users, Roles, and Branches
  const [
    { data: authUsers, error: authError },
    { data: userRoles, error: rolesError },
    { data: stores, error: storesError }
  ] = await Promise.all([
    supabaseAdmin.auth.admin.listUsers(),
    supabaseAdmin.from('user_roles').select('*'),
    supabaseAdmin.from('stores').select('*').eq('is_active', true).order('name', { ascending: true })
  ])

  if (authError || rolesError || storesError) {
    console.error('Error fetching admin data:', authError || rolesError || storesError)
  }

  // Map users: read full_name straight from Supabase Auth user_metadata!
  const mappedUsers = authUsers?.users.map((u) => {
    const roleRecord = userRoles?.find(r => r.id === u.id)
    const storeRecord = stores?.find(s => s.id === roleRecord?.store_id)

    return {
      id: u.id,
      email: u.email || 'No Email',
      full_name: (u.user_metadata?.full_name as string) || (u.email ? u.email.split('@')[0] : 'Staff Member'),
      created_at: u.created_at,
      role: (roleRecord?.role || 'SELLS') as UserRole,
      store_id: roleRecord?.store_id || null,
      store_name: storeRecord?.name || 'Unassigned'
    }
  }).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) || []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
        <p className="text-sm text-gray-500 mt-1">Manage staff accounts, assign branches, and modify system roles.</p>
      </div>

      <UsersClient 
        initialUsers={mappedUsers} 
        stores={(stores as StoreLocation[]) || []} 
      />
    </div>
  )
}