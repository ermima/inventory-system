// src/app/api/backup/download/route.ts
// Settings > Backup > "Download backup". Read-only: it only reads the data.
import { NextResponse } from 'next/server'
import { requireSettingsAccess } from '@/lib/access'
import { buildBackupZip, collectBackup, localDate, safeFileName } from '@/lib/backup'
import { recordBackupRun } from '@/lib/backupRunner'
import { getAppSettings } from '@/lib/settings'
import { logActivity } from '@/lib/activity'

export const maxDuration = 60

export async function GET() {
  const access = await requireSettingsAccess()
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.error.startsWith('You must') ? 401 : 403 })
  }

  try {
    const settings = await getAppSettings()
    const data = await collectBackup()
    const zip = buildBackupZip(data, settings.company_name)

    await recordBackupRun({
      kind: 'download',
      ok: true,
      message: `Downloaded (${(zip.length / 1024).toFixed(0)} KB, ${data.totalRows} rows).`,
      sizeBytes: zip.length,
      counts: data.counts,
      triggeredBy: access.user.email,
    })
    logActivity({
      action: 'backup.download',
      entity: 'backup',
      summary: `Downloaded a backup (${data.totalRows} rows, ${(zip.length / 1024).toFixed(0)} KB)`,
      details: { counts: data.counts },
    })

    const filename = `${safeFileName(settings.company_name)}-backup-${localDate()}.zip`
    return new Response(zip as unknown as BodyInit, {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': String(zip.length),
        'Cache-Control': 'no-store',
      },
    })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Backup failed.'
    await recordBackupRun({ kind: 'download', ok: false, message, triggeredBy: access.user.email })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
