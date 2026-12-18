// src/lib/activity.ts
import 'server-only'
import { after } from 'next/server'
import { headers } from 'next/headers'
import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { getAuthUser } from '@/utils/supabase/auth'

export interface ActivityEntry {
  /** e.g. 'item.create', 'sale.checkout', 'auth.login' */
  action: string
  entity?: string
  entityId?: string
  /** One short human sentence shown in the Activity Log. Never put passwords here. */
  summary?: string
  details?: Record<string, unknown>
  /** Only needed when nobody is signed in yet (login) or just signed out (logout). */
  actor?: { id?: string | null; email?: string | null; role?: string | null }
}

/**
 * Write one line to the Activity Log.
 *
 * It runs AFTER the response is sent, so it never slows an action down, and it can
 * never make an action fail: any problem is swallowed (and printed to the server log).
 * Call it only after the action really succeeded.
 */
export function logActivity(entry: ActivityEntry): void {
  try {
    after(async () => {
      try {
        let actor = entry.actor ?? {}
        if (!actor.id && !actor.email) {
          const supabase = await createClient()
          const user = await getAuthUser(supabase)
          if (user) actor = { id: user.id, email: user.email }
        }

        const admin = createAdminClient()

        let role = actor.role ?? null
        if (!role && actor.id) {
          const { data } = await admin.from('user_roles').select('role').eq('id', actor.id).maybeSingle()
          role = (data?.role as string | undefined) ?? null
        }

        const h = await headers()
        const ip = (h.get('x-forwarded-for') ?? '').split(',')[0].trim() || h.get('x-real-ip') || null
        const userAgent = h.get('user-agent')?.slice(0, 300) ?? null

        let details: Record<string, unknown> | null = entry.details ?? null
        if (details && JSON.stringify(details).length > 8000) details = { note: 'details too large to store' }

        const { error } = await admin.from('activity_logs').insert({
          user_id: actor.id ?? null,
          user_email: actor.email ?? null,
          user_role: role,
          action: entry.action,
          entity: entry.entity ?? null,
          entity_id: entry.entityId ?? null,
          summary: entry.summary ? entry.summary.slice(0, 300) : null,
          details,
          ip,
          user_agent: userAgent,
        })
        if (error) console.error('Activity log insert failed:', error.message)
      } catch (e) {
        console.error('Activity log failed:', e instanceof Error ? e.message : e)
      }
    })
  } catch (e) {
    console.error('Activity log could not be scheduled:', e instanceof Error ? e.message : e)
  }
}
