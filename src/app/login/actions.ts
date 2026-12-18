// src/app/login/actions.ts
'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js'
import { logActivity } from '@/lib/activity'

type LoginState = { error?: string; email?: string }

// Supabase messages are technical; show people something they can act on.
function friendlyLoginError(message: string): string {
  const text = message.toLowerCase()
  if (text.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please try again.'
  }
  if (text.includes('email not confirmed')) {
    return 'Please confirm your email address first, then sign in.'
  }
  return message
}

/**
 * Used by the login form (useActionState). Returns the error to the page
 * instead of redirecting, so the form keeps its state and the button can show
 * a loading spinner until the dashboard is ready.
 */
export async function signInAction(
  _prevState: LoginState,
  formData: FormData
): Promise<LoginState> {
  const email = String(formData.get('email') ?? '').trim()
  const password = String(formData.get('password') ?? '')

  if (!email || !password) {
    return { error: 'Please enter your email and password.', email }
  }

  try {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      // Never log the password: only who tried and why it failed.
      logActivity({
        action: 'auth.login_failed',
        entity: 'auth',
        summary: `Failed login attempt for ${email}`,
        details: { email, reason: error.message },
        actor: { email },
      })
      return { error: friendlyLoginError(error.message), email }
    }
    logActivity({
      action: 'auth.login',
      entity: 'auth',
      summary: `${data.user?.email ?? email} logged in`,
      actor: { id: data.user?.id, email: data.user?.email ?? email },
    })
  } catch {
    return { error: 'Could not reach the server. Check your connection and try again.', email }
  }

  // redirect() works by throwing, so it must stay outside the try/catch above.
  revalidatePath('/', 'layout')
  redirect('/')
}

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