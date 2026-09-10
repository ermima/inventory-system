// src/app/login/actions.ts
'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js'

export async function login(formData: FormData) {
  const supabase = await createClient()
  const email = formData.get('email') as string
  const password = formData.get('password') as string

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error) {
    return redirect(`/login?message=${error.message}`)
  }

  revalidatePath('/', 'layout')
  redirect('/')
}

export async function signup(formData: FormData) {
  const supabase = await createClient()
  const email = formData.get('email') as string
  const password = formData.get('password') as string

  const { error, data: authData } = await supabase.auth.signUp({
    email,
    password,
  })

  if (error) {
    return redirect(`/login?message=${error.message}`)
  }

  // Use Admin client to securely assign the initial 'ADMIN' role to this user
  if (authData.user) {
    const supabaseAdmin = createSupabaseAdmin(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
    
    // Check if role exists to avoid duplicate errors, then insert
    const { data: existingRole } = await supabaseAdmin
      .from('user_roles')
      .select('id')
      .eq('id', authData.user.id)
      .single()

    if (!existingRole) {
      await supabaseAdmin.from('user_roles').insert([
        { id: authData.user.id, role: 'ADMIN' }
      ])
    }
  }

  revalidatePath('/', 'layout')
  redirect('/')
}