// src/app/(dashboard)/layout.tsx
import { createClient } from '@/utils/supabase/server'
import { getAuthUser } from '@/utils/supabase/auth'
import { getBranding } from '@/lib/settings'
import { redirect } from 'next/navigation'
import { UserRole } from '@/types/database'
import DashboardLayoutClient from '@/components/DashboardLayoutClient'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()

  // 1. Check if user is logged in
  const user = await getAuthUser(supabase)
  if (!user) {
    redirect('/login')
  }

  // 2. Fetch the role and the company branding at the same time
  const [{ data: roleData }, branding] = await Promise.all([
    supabase.from('user_roles').select('role').eq('id', user.id).single(),
    getBranding(),
  ])

  let userRole: UserRole = 'SELLS'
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
      branding={branding}
    >
      {children}
    </DashboardLayoutClient>
  )
}
