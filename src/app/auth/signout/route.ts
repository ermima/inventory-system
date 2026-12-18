// src/app/auth/signout/route.ts
import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { NextResponse } from 'next/server'
import { logActivity } from '@/lib/activity'

export async function POST(request: Request) {
  const supabase = await createClient()

  // Check if a user's logged in
  const { data: { user } } = await supabase.auth.getUser()

  if (user) {
    await supabase.auth.signOut()
    logActivity({
      action: 'auth.logout',
      entity: 'auth',
      summary: `${user.email ?? 'A user'} logged out`,
      actor: { id: user.id, email: user.email },
    })
  }

  revalidatePath('/', 'layout')

  // Safely get the origin (handles localhost, Railway, and Cloudflare subdomains like inventory.smuniai.com)
  const requestUrl = new URL(request.url)
  const origin = request.headers.get('origin') || `${requestUrl.protocol}//${requestUrl.host}`

  return NextResponse.redirect(`${origin}/login`, {
    status: 302,
  })
}