// src/app/(dashboard)/users/actions.ts
'use server'

import { createClient } from '@/utils/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { revalidatePath } from 'next/cache'
import { UserRole } from '@/types/database'
import { logActivity } from '@/lib/activity'

const supabaseAdmin = createAdminClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function verifyAdmin() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return false

  const { data } = await supabase.from('user_roles').select('role').eq('id', user.id).single()
  return data?.role === 'ADMIN'
}

export async function createUser(formData: FormData) {
  const isAdmin = await verifyAdmin()
  if (!isAdmin) return { error: 'Unauthorized. Admins only.' }

  const fullName = formData.get('full_name') as string
  const email = formData.get('email') as string
  const password = formData.get('password') as string
  const role = formData.get('role') as UserRole
  const storeId = formData.get('store_id') as string

  if (password.length < 6) return { error: 'Password must be at least 6 characters.' }

  // 1. Create User in Supabase Auth & store name in native user_metadata!
  const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName } // Native to Supabase Auth!
  })

  if (authError) return { error: authError.message }

  // 2. Save only the Role and Branch in user_roles
  if (authData.user) {
    const { error: roleError } = await supabaseAdmin
      .from('user_roles')
      .upsert({ 
        id: authData.user.id, 
        role: role,
        store_id: storeId || null
      })

    if (roleError) return { error: roleError.message }
  }

  logActivity({ action: 'user.create', entity: 'user', entityId: authData.user?.id, summary: `Created user ${email} as ${role}`, details: { email, role, storeId: storeId || null } })
  revalidatePath('/users')
  return { success: true }
}

export async function updateUserRole(userId: string, newRole: UserRole) {
  const isAdmin = await verifyAdmin()
  if (!isAdmin) return { error: 'Unauthorized' }

  const { error } = await supabaseAdmin.from('user_roles').update({ role: newRole }).eq('id', userId)
  if (error) return { error: error.message }

  const { data: target } = await supabaseAdmin.auth.admin.getUserById(userId)
  logActivity({ action: 'user.role', entity: 'user', entityId: userId, summary: `Changed the role of ${target?.user?.email ?? userId} to ${newRole}`, details: { newRole } })
  revalidatePath('/users')
  return { success: true }
}

export async function deleteUser(userId: string) {
  const isAdmin = await verifyAdmin()
  if (!isAdmin) return { error: 'Unauthorized' }

  const { data: target } = await supabaseAdmin.auth.admin.getUserById(userId)
  const { error } = await supabaseAdmin.auth.admin.deleteUser(userId)
  if (error) return { error: error.message }

  logActivity({ action: 'user.delete', entity: 'user', entityId: userId, summary: `Deleted user ${target?.user?.email ?? userId}` })
  revalidatePath('/users')
  return { success: true }
}