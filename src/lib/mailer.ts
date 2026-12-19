// src/lib/mailer.ts
import 'server-only'
import nodemailer from 'nodemailer'
import type { AppSettings } from './branding'

export const EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/

/** "a@x.com, b@y.com; c@z.com" -> clean unique list (max 5). */
export function parseRecipients(text: string): { list: string[]; invalid: string[] } {
  const parts = text.split(/[\s,;]+/).map((s) => s.trim().toLowerCase()).filter(Boolean)
  const list: string[] = []
  const invalid: string[] = []
  for (const p of parts) {
    if (!EMAIL_RE.test(p)) invalid.push(p)
    else if (!list.includes(p)) list.push(p)
  }
  return { list: list.slice(0, 5), invalid }
}

export function mailerConfigProblem(s: AppSettings, password: string | null): string | null {
  if (!s.smtp_host) return 'Enter the e-mail server (SMTP host).'
  if (!s.smtp_user || !EMAIL_RE.test(s.smtp_user)) return 'Enter the sender e-mail address (the account that sends the backup).'
  if (!password) return 'Enter the sender e-mail password (for Gmail: an App Password).'
  return null
}

export async function sendMail(
  s: AppSettings,
  password: string,
  mail: { to: string[]; subject: string; text: string; replyTo?: string; attachment?: { filename: string; content: Buffer } }
): Promise<void> {
  const transporter = nodemailer.createTransport({
    host: s.smtp_host!,
    port: s.smtp_port ?? 587,
    secure: !!s.smtp_secure,
    auth: { user: s.smtp_user!, pass: password },
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 40_000,
  })

  await transporter.sendMail({
    from: { name: s.smtp_from_name || s.company_name, address: s.smtp_user! },
    to: mail.to,
    subject: mail.subject,
    text: mail.text,
    ...(mail.replyTo ? { replyTo: mail.replyTo } : {}),
    attachments: mail.attachment ? [{ filename: mail.attachment.filename, content: mail.attachment.content, contentType: 'application/zip' }] : [],
  })
}

/** Turn a technical mail error into something a person can act on. Never includes the password. */
export function friendlyMailError(e: unknown): string {
  const err = e as { code?: string; responseCode?: number; message?: string }
  const msg = (err?.message ?? 'Unknown error').replace(/\s+/g, ' ')
  if (err?.code === 'EAUTH' || err?.responseCode === 535) {
    return 'The e-mail server refused the login. Check the sender e-mail and password. For Gmail you must use an App Password (not your normal password).'
  }
  if (err?.code === 'ECONNECTION' || err?.code === 'ESOCKET' || err?.code === 'ETIMEDOUT' || err?.code === 'ENOTFOUND' || err?.code === 'ECONNREFUSED') {
    return 'Could not connect to the e-mail server. Check the host and port (Gmail: smtp.gmail.com, port 465 with "Secure" on, or 587 with it off).'
  }
  if (err?.responseCode === 552 || /size|too large/i.test(msg)) {
    return 'The backup file is too large for the e-mail server. Use "Download backup" instead.'
  }
  return msg.slice(0, 300)
}
