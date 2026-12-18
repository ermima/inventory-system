// src/utils/supabase/auth.ts
import type { SupabaseClient } from '@supabase/supabase-js'

export interface AuthUser {
  id: string
  email: string | null
}

/**
 * Who is signed in, WITHOUT a round trip to the auth server when possible.
 *
 * getClaims() checks the login token's signature and expiry on the server itself
 * (and refreshes the session when it is about to expire). If the project uses the
 * older shared-secret tokens it quietly falls back to asking the auth server, so
 * it is always at least as safe as before and usually much faster.
 *
 * Use it to render pages. Keep supabase.auth.getUser() for actions that change data.
 */
export async function getAuthUser(supabase: SupabaseClient): Promise<AuthUser | null> {
  const { data, error } = await supabase.auth.getClaims()
  const claims = data?.claims
  if (error || !claims?.sub) return null
  return { id: claims.sub, email: typeof claims.email === 'string' ? claims.email : null }
}
