// src/app/(dashboard)/settings/actions.ts
'use server'

import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/utils/supabase/admin'
import { requireSettingsAccess } from '@/lib/access'
import { getAppSettings } from '@/lib/settings'
import { logActivity } from '@/lib/activity'
import { HEX_COLOR } from '@/lib/branding'
import { EMAIL_RE, friendlyMailError, mailerConfigProblem, parseRecipients, sendMail } from '@/lib/mailer'
import { runEmailBackup } from '@/lib/backupRunner'

type Result = { ok: boolean; message: string; warning?: string }

const fail = (message: string): Result => ({ ok: false, message })

/* ------------------------------------------------------------------ branding */

export async function saveBrandingAction(input: {
  companyName: string
  subtitle: string
  brandColor: string
}): Promise<Result> {
  const access = await requireSettingsAccess()
  if (!access.ok) return fail(access.error)

  const companyName = String(input.companyName ?? '').trim()
  const subtitle = String(input.subtitle ?? '').trim()
  const brandColor = String(input.brandColor ?? '').trim()

  if (!companyName) return fail('Enter the company name.')
  if (companyName.length > 60) return fail('The company name is too long (60 letters at most).')
  if (subtitle.length > 40) return fail('The line under the name is too long (40 letters at most).')
  if (!HEX_COLOR.test(brandColor)) return fail('Choose a valid colour.')

  const { error } = await createAdminClient()
    .from('app_settings')
    .update({
      company_name: companyName,
      company_subtitle: subtitle,
      brand_color: brandColor.toLowerCase(),
      updated_at: new Date().toISOString(),
      updated_by: access.user.email,
    })
    .eq('id', 1)
  if (error) return fail(`Could not save: ${error.message}`)

  logActivity({
    action: 'settings.branding',
    entity: 'settings',
    summary: `Changed company branding (name: ${companyName}, colour: ${brandColor.toLowerCase()})`,
    details: { companyName, subtitle, brandColor },
  })
  revalidatePath('/', 'layout')
  return { ok: true, message: 'Branding saved.' }
}

type ImageKind = 'sidebar' | 'login' | 'favicon'
const IMAGE_COLUMN: Record<ImageKind, 'sidebar_logo_url' | 'login_logo_url' | 'favicon_url'> = {
  sidebar: 'sidebar_logo_url',
  login: 'login_logo_url',
  favicon: 'favicon_url',
}
const IMAGE_LABEL: Record<ImageKind, string> = { sidebar: 'sidebar logo', login: 'login logo', favicon: 'browser icon' }
const MAX_IMAGE_BYTES = 1_000_000

/** Look at the first bytes of the file: the real type, not what the name or browser claims. */
function sniffImage(bytes: Uint8Array): { mime: string; ext: string } | null {
  const b = bytes
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { mime: 'image/png', ext: 'png' }
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' }
  if (b.length > 12 && String.fromCharCode(b[0], b[1], b[2], b[3]) === 'RIFF' && String.fromCharCode(b[8], b[9], b[10], b[11]) === 'WEBP') {
    return { mime: 'image/webp', ext: 'webp' }
  }
  if (b.length > 4 && b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0) return { mime: 'image/x-icon', ext: 'ico' }
  return null
}

function objectPathFromUrl(url: string | null): string | null {
  if (!url) return null
  const marker = '/storage/v1/object/public/branding/'
  const i = url.indexOf(marker)
  return i === -1 ? null : decodeURIComponent(url.slice(i + marker.length).split('?')[0])
}

export async function uploadBrandingImageAction(
  kind: ImageKind,
  formData: FormData
): Promise<Result & { url?: string }> {
  const access = await requireSettingsAccess()
  if (!access.ok) return fail(access.error)
  if (!(kind in IMAGE_COLUMN)) return fail('Unknown picture type.')

  const file = formData.get('file')
  if (!(file instanceof File) || file.size === 0) return fail('Choose a picture first.')
  if (file.size > MAX_IMAGE_BYTES) return fail('The picture is too big (1 MB at most).')

  const bytes = new Uint8Array(await file.arrayBuffer())
  const type = sniffImage(bytes)
  if (!type) return fail('Only PNG, JPG, WEBP or ICO pictures are allowed.')

  const admin = createAdminClient()
  const column = IMAGE_COLUMN[kind]
  const settings = await getAppSettings()
  const path = `${kind}-${Date.now()}.${type.ext}`

  const { error: uploadError } = await admin.storage
    .from('branding')
    .upload(path, bytes, { contentType: type.mime, cacheControl: '31536000', upsert: false })
  if (uploadError) return fail(`Could not upload the picture: ${uploadError.message}`)

  const { data: pub } = admin.storage.from('branding').getPublicUrl(path)
  const { error: saveError } = await admin
    .from('app_settings')
    .update({ [column]: pub.publicUrl, updated_at: new Date().toISOString(), updated_by: access.user.email })
    .eq('id', 1)
  if (saveError) {
    await admin.storage.from('branding').remove([path])
    return fail(`Could not save: ${saveError.message}`)
  }

  // Tidy up the picture that was replaced.
  const old = objectPathFromUrl(settings[column])
  if (old) await admin.storage.from('branding').remove([old])

  logActivity({ action: 'settings.image', entity: 'settings', summary: `Changed the ${IMAGE_LABEL[kind]}` })
  revalidatePath('/', 'layout')
  return { ok: true, message: `The ${IMAGE_LABEL[kind]} was saved.`, url: pub.publicUrl }
}

export async function removeBrandingImageAction(kind: ImageKind): Promise<Result> {
  const access = await requireSettingsAccess()
  if (!access.ok) return fail(access.error)
  if (!(kind in IMAGE_COLUMN)) return fail('Unknown picture type.')

  const admin = createAdminClient()
  const column = IMAGE_COLUMN[kind]
  const settings = await getAppSettings()

  const { error } = await admin
    .from('app_settings')
    .update({ [column]: null, updated_at: new Date().toISOString(), updated_by: access.user.email })
    .eq('id', 1)
  if (error) return fail(`Could not save: ${error.message}`)

  const old = objectPathFromUrl(settings[column])
  if (old) await admin.storage.from('branding').remove([old])

  logActivity({ action: 'settings.image', entity: 'settings', summary: `Removed the ${IMAGE_LABEL[kind]} (default restored)` })
  revalidatePath('/', 'layout')
  return { ok: true, message: `The ${IMAGE_LABEL[kind]} was removed. The default is shown again.` }
}

/* ----------------------------------------------------------------- activity log */

export async function saveLogRetentionAction(days: number): Promise<Result> {
  const access = await requireSettingsAccess()
  if (!access.ok) return fail(access.error)

  const n = Math.floor(Number(days))
  if (!Number.isFinite(n) || n < 1 || n > 90) return fail('Choose between 1 and 90 days.')

  const admin = createAdminClient()
  const { error } = await admin
    .from('app_settings')
    .update({ log_retention_days: n, updated_at: new Date().toISOString(), updated_by: access.user.email })
    .eq('id', 1)
  if (error) return fail(`Could not save: ${error.message}`)

  logActivity({ action: 'settings.logs', entity: 'settings', summary: `Activity logs are now kept for ${n} day${n === 1 ? '' : 's'}` })
  revalidatePath('/settings')
  return { ok: true, message: `Logs are kept for ${n} day${n === 1 ? '' : 's'}, then deleted automatically.` }
}

/* ------------------------------------------------------------------------ backup */

async function appOrigin(): Promise<string | null> {
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host')
  if (!host) return null
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)
  const proto = local ? 'http' : 'https'
  return `${proto}://${host}`
}

export async function saveBackupSettingsAction(input: {
  enabled: boolean
  recipients: string
  time: string
  smtpHost: string
  smtpPort: number
  smtpSecure: boolean
  smtpUser: string
  fromName: string
  /** Empty = keep the password that is already saved. */
  password: string
}): Promise<Result> {
  const access = await requireSettingsAccess()
  if (!access.ok) return fail(access.error)

  const admin = createAdminClient()

  const { list, invalid } = parseRecipients(String(input.recipients ?? ''))
  if (invalid.length > 0) return fail(`This is not a valid e-mail address: ${invalid[0]}`)

  const time = String(input.time ?? '')
  if (!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(time)) return fail('Choose a valid time.')

  const smtpHost = String(input.smtpHost ?? '').trim().toLowerCase()
  const smtpUser = String(input.smtpUser ?? '').trim()
  const smtpPort = Math.floor(Number(input.smtpPort))
  if (smtpHost && !/^[a-z0-9.-]+$/.test(smtpHost)) return fail('The e-mail server name looks wrong (example: smtp.gmail.com).')
  if (smtpUser && !EMAIL_RE.test(smtpUser)) return fail('The sender e-mail address looks wrong.')
  if (!Number.isFinite(smtpPort) || smtpPort < 1 || smtpPort > 65535) return fail('The port must be a number (587 or 465).')

  const password = String(input.password ?? '')
  if (password.length > 200) return fail('That password is too long.')

  if (password) {
    const { error } = await admin.rpc('set_smtp_password', { p_password: password })
    if (error) return fail(`Could not store the password safely: ${error.message}`)
  }
  const { data: hasPassword } = await admin.rpc('has_smtp_password')

  if (input.enabled) {
    if (list.length === 0) return fail('Add at least one e-mail address to receive the backup.')
    if (!smtpHost) return fail('Enter the e-mail server (SMTP host) first.')
    if (!smtpUser) return fail('Enter the sender e-mail address first.')
    if (!hasPassword) return fail('Enter the sender e-mail password first.')
  }

  const origin = await appOrigin()

  const { error: saveError } = await admin
    .from('app_settings')
    .update({
      backup_enabled: !!input.enabled,
      backup_recipients: list.join(', '),
      backup_time: time,
      smtp_host: smtpHost || null,
      smtp_port: smtpPort,
      smtp_secure: !!input.smtpSecure,
      smtp_user: smtpUser || null,
      smtp_from_name: String(input.fromName ?? '').trim().slice(0, 60) || null,
      ...(origin ? { app_url: origin } : {}),
      updated_at: new Date().toISOString(),
      updated_by: access.user.email,
    })
    .eq('id', 1)
  if (saveError) return fail(`Could not save: ${saveError.message}`)

  // Turn the daily schedule on or off in the database.
  let warning: string | undefined
  const { error: scheduleError } = await admin.rpc('set_backup_schedule', { p_enabled: !!input.enabled, p_time: time })
  if (scheduleError) {
    warning = `Saved, but the daily schedule could not be set: ${scheduleError.message}`
  }

  logActivity({
    action: 'settings.backup',
    entity: 'settings',
    summary: input.enabled
      ? `Automatic backup switched ON (every day at ${time}, to ${list.join(', ')})`
      : 'Automatic backup switched OFF',
    details: { enabled: !!input.enabled, time, recipients: list, smtpHost, smtpUser, passwordChanged: !!password },
  })
  revalidatePath('/settings')

  return {
    ok: !warning,
    warning,
    message: warning
      ? warning
      : input.enabled
        ? `Saved. A backup will be e-mailed every day at ${time} (Ethiopia time).`
        : 'Saved. Automatic backup is off.',
  }
}

export async function sendTestEmailAction(): Promise<Result> {
  const access = await requireSettingsAccess()
  if (!access.ok) return fail(access.error)

  const settings = await getAppSettings()
  const admin = createAdminClient()
  const { list } = parseRecipients(settings.backup_recipients)
  if (list.length === 0) return fail('Save at least one backup e-mail address first.')

  const { data: password } = await admin.rpc('get_smtp_password')
  const problem = mailerConfigProblem(settings, (password as string | null) ?? null)
  if (problem) return fail(`${problem} Save the settings first.`)

  try {
    await sendMail(settings, password as string, {
      to: list,
      subject: `${settings.company_name} - test e-mail`,
      text: `This is a test from ${settings.company_name}.\n\nIf you can read this, backups can be e-mailed to this address.`,
    })
  } catch (e) {
    return fail(friendlyMailError(e))
  }

  logActivity({ action: 'backup.test_email', entity: 'backup', summary: `Sent a test e-mail to ${list.join(', ')}` })
  return { ok: true, message: `Test e-mail sent to ${list.join(', ')}. Check the inbox (and spam).` }
}

export async function runBackupNowAction(): Promise<Result> {
  const access = await requireSettingsAccess()
  if (!access.ok) return fail(access.error)

  const result = await runEmailBackup('email', access.user.email)
  logActivity({
    action: 'backup.email',
    entity: 'backup',
    summary: result.ok ? `E-mailed a backup to ${result.sentTo?.join(', ')}` : `E-mailing a backup FAILED: ${result.message}`,
    details: { ok: result.ok, sizeBytes: result.sizeBytes },
  })
  revalidatePath('/settings')
  return { ok: result.ok, message: result.message }
}
