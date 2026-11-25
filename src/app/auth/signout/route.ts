// src/app/auth/signout/route.ts
import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  const supabase = await createClient()

  // Check if a user's logged in
  const { data: { user } } = await supabase.auth.getUser()

  if (user) {
    await supabase.auth.signOut()
  }

  revalidatePath('/', 'layout')

  // Safely get the origin (handles localhost, Railway, and Cloudflare subdomains like inventory.smuniai.com)
  const requestUrl = new URL(request.url)
  const origin = request.headers.get('origin') || `${requestUrl.protocol}//${requestUrl.host}`

  return NextResponse.redirect(`${origin}/login`, {
    status: 302,
  })
}