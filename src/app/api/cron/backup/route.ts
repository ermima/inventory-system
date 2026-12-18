// src/app/api/cron/backup/route.ts
// Called once a day by the database schedule (pg_cron) when automatic backup is ON.
// It is protected by a secret token that only the database and this server know.
import { NextResponse } from 'next/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { getAppSettings } from '@/lib/settings'
import { runEmailBackup } from '@/lib/backupRunner'
import { logActivity } from '@/lib/activity'

export const maxDuration = 60

export async function POST(request: Request) {
  const auth = request.headers.get('authorization') ?? ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const admin = createAdminClient()
  const { data: valid, error } = await admin.rpc('verify_backup_token', { p_token: token })
  if (error || valid !== true) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Old logs are also cleaned here, as a second safety net next to the database's own daily job.
  await admin.rpc('prune_activity_logs')

  const settings = await getAppSettings()
  if (!settings.backup_enabled) return NextResponse.json({ skipped: 'Automatic backup is switched off.' })

  const result = await runEmailBackup('auto', 'automatic schedule')
  logActivity({
    action: 'backup.auto',
    entity: 'backup',
    summary: result.ok ? 'Automatic daily backup e-mailed' : `Automatic daily backup FAILED: ${result.message}`,
    details: { ok: result.ok, sentTo: result.sentTo, sizeBytes: result.sizeBytes },
    actor: { email: 'system (daily schedule)', role: 'SYSTEM' },
  })

  return NextResponse.json({ ok: result.ok, message: result.message }, { status: result.ok ? 200 : 500 })
}
