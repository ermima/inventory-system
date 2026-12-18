// src/middleware.ts
import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { getAuthUser } from '@/utils/supabase/auth'

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // getClaims() checks the login token on this server (no round trip to the auth server
  // when the project uses signed tokens), which makes every click noticeably faster.
  const user = await getAuthUser(supabase)

  const path = request.nextUrl.pathname

  // The public website. A visitor who is not signed in sees it at "/" (the address of the
  // dashboard is unchanged for staff who are signed in). It is also reachable at /site.
  if (!user && path === '/') {
    const url = request.nextUrl.clone()
    url.pathname = '/site'
    const rewritten = NextResponse.rewrite(url)
    supabaseResponse.cookies.getAll().forEach((c) => rewritten.cookies.set(c))
    return rewritten
  }
  const isPublicPage = path === '/site' || path.startsWith('/site/') || path === '/robots.txt' || path === '/sitemap.xml'

  // If user is not signed in and trying to access a private route, redirect to login
  if (!user && !path.startsWith('/login') && !isPublicPage) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  // If user is signed in and trying to access login, redirect to dashboard
  if (user && request.nextUrl.pathname === '/login') {
    const url = request.nextUrl.clone()
    url.pathname = '/'
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - auth/signout (signout route)
     * - api/cron (called by the database schedule with its own secret token)
     */
    '/((?!_next/static|_next/image|favicon.ico|auth/signout|api/cron|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}