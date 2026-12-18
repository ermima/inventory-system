// src/lib/access.ts
import 'server-only'
import { createClient } from '@/utils/supabase/server'
import type { UserRole } from '@/types/database'

export type SettingsAccess =
  | { ok: true; user: { id: string; email: string | null }; role: UserRole }
  | { ok: false; error: string }

/**
 * Settings (branding, activity log, backups) are for administrators and managers.
 * Always call this at the top of every settings action and settings route: the
 * hidden menu item is a convenience, this is the real lock.
 */
export async function requireSettingsAccess(): Promise<SettingsAccess> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'You must be signed in.' }

  const { data } = await supabase.from('user_roles').select('role').eq('id', user.id).single()
  const role = (data?.role ?? 'SELLS') as UserRole
  if (role !== 'ADMIN' && role !== 'MANAGER') {
    return { ok: false, error: 'Only an administrator or manager can open Settings.' }
  }
  return { ok: true, user: { id: user.id, email: user.email ?? null }, role }
}
