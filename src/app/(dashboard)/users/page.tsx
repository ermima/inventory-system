// src/app/(dashboard)/users/page.tsx
import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import UsersClient from './UsersClient'

export const revalidate = 0

export default async function UsersPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Security Check: Only ADMIN can manage users
  const { data: roleData } = await supabase
    .from('user_roles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (roleData?.role !== 'ADMIN') {
    redirect('/')
  }

  // Fetch users from our secure view
  const { data: users, error } = await supabase
    .from('admin_user_list')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching users:', error)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
        <p className="text-sm text-gray-500 mt-1">Manage system access, assign roles, and remove users.</p>
      </div>

      <UsersClient initialUsers={users || []} />
    </div>
  )
}