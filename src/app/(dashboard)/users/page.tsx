// src/app/(dashboard)/users/page.tsx
import { createClient } from '@/utils/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { redirect } from 'next/navigation'
import UsersClient from './UsersClient'
import { UserRole } from '@/types/database'

export const revalidate = 0

export default async function UsersPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: roleData } = await supabase.from('user_roles').select('role').eq('id', user.id).single()
  if (roleData?.role !== 'ADMIN') redirect('/')

  // Use Admin Client to securely fetch ALL users from the hidden auth system
  const supabaseAdmin = createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { data: authUsers, error: authError } = await supabaseAdmin.auth.admin.listUsers()
  
  // Fetch custom roles
  const { data: userRoles, error: rolesError } = await supabaseAdmin.from('user_roles').select('*')

  if (authError || rolesError) {
    console.error('Error fetching data:', authError || rolesError)
  }

  // Merge the auth users with our custom roles table
  const mappedUsers = authUsers?.users.map((u) => {
    const roleRecord = userRoles?.find(r => r.id === u.id)
    return {
      id: u.id,
      email: u.email || 'No Email',
      created_at: u.created_at,
      role: (roleRecord?.role || 'SELLS') as UserRole
    }
  }).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) || []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
        <p className="text-sm text-gray-500 mt-1">Manage system access, assign roles, and create new users.</p>
      </div>

      <UsersClient initialUsers={mappedUsers} />
    </div>
  )
}