// src/app/(dashboard)/users/actions.ts
'use server'

import { createClient } from '@/utils/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { revalidatePath } from 'next/cache'
import { UserRole } from '@/types/database'

// Helper to check if current user is ADMIN
async function verifyAdmin() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return false

  const { data } = await supabase
    .from('user_roles')
    .select('role')
    .eq('id', user.id)
    .single()

  return data?.role === 'ADMIN'
}

export async function updateUserRole(userId: string, newRole: UserRole) {
  const isAdmin = await verifyAdmin()
  if (!isAdmin) return { error: 'Unauthorized. Admins only.' }

  // Use Admin client to bypass RLS for role updating
  const supabaseAdmin = createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { error } = await supabaseAdmin
    .from('user_roles')
    .upsert({ id: userId, role: newRole })

  if (error) return { error: error.message }

  revalidatePath('/users')
  return { success: true }
}

export async function deleteUser(userId: string) {
  const isAdmin = await verifyAdmin()
  if (!isAdmin) return { error: 'Unauthorized. Admins only.' }

  const supabaseAdmin = createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  // Delete user from Supabase Auth (cascades to user_roles automatically due to foreign key)
  const { error } = await supabaseAdmin.auth.admin.deleteUser(userId)

  if (error) return { error: error.message }

  revalidatePath('/users')
  return { success: true }
}