// src/app/(dashboard)/users/actions.ts
'use server'

import { createClient } from '@/utils/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { revalidatePath } from 'next/cache'
import { UserRole } from '@/types/database'

// Initialize Admin Client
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

// CREATE USER ACTION
export async function createUser(formData: FormData) {
  const isAdmin = await verifyAdmin()
  if (!isAdmin) return { error: 'Unauthorized. Admins only.' }

  const email = formData.get('email') as string
  const password = formData.get('password') as string
  const role = formData.get('role') as UserRole

  if (password.length < 6) return { error: 'Password must be at least 6 characters.' }

  // 1. Create the user in Auth (email_confirm: true skips the email verification requirement)
  const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
    email: email,
    password: password,
    email_confirm: true 
  })

  if (authError) return { error: authError.message }

  // 2. Assign their role in the database
  if (authData.user) {
    const { error: roleError } = await supabaseAdmin
      .from('user_roles')
      .upsert({ id: authData.user.id, role: role })

    if (roleError) return { error: roleError.message }
  }

  revalidatePath('/users')
  return { success: true }
}

// UPDATE ROLE ACTION
export async function updateUserRole(userId: string, newRole: UserRole) {
  const isAdmin = await verifyAdmin()
  if (!isAdmin) return { error: 'Unauthorized' }

  const { error } = await supabaseAdmin.from('user_roles').upsert({ id: userId, role: newRole })
  if (error) return { error: error.message }

  revalidatePath('/users')
  return { success: true }
}

// DELETE USER ACTION
export async function deleteUser(userId: string) {
  const isAdmin = await verifyAdmin()
  if (!isAdmin) return { error: 'Unauthorized' }

  const { error } = await supabaseAdmin.auth.admin.deleteUser(userId)
  if (error) return { error: error.message }

  revalidatePath('/users')
  return { success: true }
}