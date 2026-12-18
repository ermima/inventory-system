// src/lib/backupRunner.ts
import 'server-only'
import { createAdminClient } from '@/utils/supabase/admin'
import { getAppSettings } from './settings'
import { buildBackupZip, collectBackup, localDate, localDateTime, safeFileName } from './backup'
import { friendlyMailError, mailerConfigProblem, parseRecipients, sendMail } from './mailer'

export type BackupKind = 'auto' | 'email' | 'download'

export interface BackupResult {
  ok: boolean
  message: string
  sizeBytes?: number
  totalRows?: number
  sentTo?: string[]
}

/** Remember how a backup went (shown in Settings > Backup). Never throws. */
export async function recordBackupRun(run: {
  kind: BackupKind
  ok: boolean
  message: string
  sizeBytes?: number
  counts?: Record<string, number>
  triggeredBy?: string | null
}): Promise<void> {
  try {
    const admin = createAdminClient()
    await admin.from('backup_runs').insert({
      kind: run.kind,
      status: run.ok ? 'ok' : 'error',
      size_bytes: run.sizeBytes ?? null,
      row_counts: run.counts ?? null,
      message: run.message.slice(0, 500),
      triggered_by: run.triggeredBy ?? null,
    })
    if (run.kind !== 'download') {
      await admin
        .from('app_settings')
        .update({
          last_backup_at: new Date().toISOString(),
          last_backup_status: run.ok ? 'ok' : 'error',
          last_backup_message: run.message.slice(0, 500),
        })
        .eq('id', 1)
    }
  } catch (e) {
    console.error('Could not record backup run:', e instanceof Error ? e.message : e)
  }
}

/** Build a backup and e-mail it to the saved recipients. */
export async function runEmailBackup(kind: 'auto' | 'email', triggeredBy: string | null): Promise<BackupResult> {
  try {
    const settings = await getAppSettings()
    const admin = createAdminClient()

    const { list: to } = parseRecipients(settings.backup_recipients)
    if (to.length === 0) throw new UserFacingError('No backup e-mail address is set. Add one in Settings > Backup.')

    const { data: password } = await admin.rpc('get_smtp_password')
    const problem = mailerConfigProblem(settings, (password as string | null) ?? null)
    if (problem) throw new UserFacingError(problem)

    const data = await collectBackup()
    const zip = buildBackupZip(data, settings.company_name)
    const buffer = Buffer.from(zip)

    const date = localDate()
    const filename = `${safeFileName(settings.company_name)}-backup-${date}.zip`
    const summary = Object.entries(data.counts).map(([t, n]) => `  ${t}: ${n}`).join('\n')

    try {
      await sendMail(settings, password as string, {
        to,
        subject: `${settings.company_name} backup - ${date}`,
        text:
          `Backup of ${settings.company_name}\n` +
          `Created: ${localDateTime()} (Ethiopia time)\n` +
          `Size: ${(buffer.length / 1024).toFixed(0)} KB\n\n` +
          `Rows saved:\n${summary}\n\n` +
          `The attached file has everything in one file (backup.json) and one spreadsheet per table (csv folder).\n` +
          `Keep it safe: it contains customers, sales and prices.`,
        attachment: { filename, content: buffer },
      })
    } catch (e) {
      throw new UserFacingError(friendlyMailError(e))
    }

    const message = `Backup e-mailed to ${to.join(', ')} (${(buffer.length / 1024).toFixed(0)} KB, ${data.totalRows} rows).`
    await recordBackupRun({ kind, ok: true, message, sizeBytes: buffer.length, counts: data.counts, triggeredBy })
    return { ok: true, message, sizeBytes: buffer.length, totalRows: data.totalRows, sentTo: to }
  } catch (e) {
    const message = e instanceof UserFacingError ? e.message : `Backup failed: ${e instanceof Error ? e.message : 'unknown error'}`
    await recordBackupRun({ kind, ok: false, message, triggeredBy })
    return { ok: false, message }
  }
}

/** A message that is safe and clear enough to show to the person as it is. */
export class UserFacingError extends Error {}
