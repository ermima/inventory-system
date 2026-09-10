// src/app/(dashboard)/layout.tsx
import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import { UserRole } from '@/types/database'
import DashboardLayoutClient from '@/components/DashboardLayoutClient'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()

  // 1. Check if user is logged in
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    redirect('/login')
  }

  // 2. Fetch user role from database
  let userRole: UserRole = 'SELLS'
  const { data: roleData } = await supabase
    .from('user_roles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (roleData) {
    userRole = roleData.role as UserRole
  }

  const userInitial = user.email ? user.email.charAt(0).toUpperCase() : 'U'

  return (
    // We pass the data to our beautiful, responsive client layout wrapper!
    <DashboardLayoutClient 
      role={userRole} 
      userEmail={user.email || 'User'} 
      userInitial={userInitial}
    >
      {children}
    </DashboardLayoutClient>
  )
}