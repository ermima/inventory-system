// src/app/(dashboard)/settings/BackupForm.tsx
'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertTriangle, CheckCircle2, Download, Loader2, Mail, Send } from 'lucide-react'
import type { AppSettings } from '@/lib/branding'
import { runBackupNowAction, saveBackupSettingsAction, sendTestEmailAction } from './actions'

export interface BackupRun {
  id: number
  created_at: string
  kind: 'auto' | 'email' | 'download'
  status: 'ok' | 'error'
  size_bytes: number | null
  message: string | null
}

const KIND_LABEL: Record<string, string> = { auto: 'Automatic', email: 'E-mailed', download: 'Downloaded' }

const PRESETS = [
  { label: 'Gmail', host: 'smtp.gmail.com', port: 465, secure: true },
  { label: 'Outlook / Office 365', host: 'smtp.office365.com', port: 587, secure: false },
  { label: 'Yahoo', host: 'smtp.mail.yahoo.com', port: 465, secure: true },
]

function formatWhen(iso: string | null): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Addis_Ababa', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(new Date(iso))
}

type Note = { ok: boolean; text: string } | null

function NoteLine({ note }: { note: Note }) {
  if (!note) return null
  return (
    <p role="status" className={`text-sm flex items-start gap-1.5 ${note.ok ? 'text-green-700' : 'text-red-600'}`}>
      {note.ok ? <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" /> : <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />}
      <span className="break-words">{note.text}</span>
    </p>
  )
}

export default function BackupForm({
  settings,
  hasPassword,
  runs,
}: {
  settings: AppSettings
  hasPassword: boolean
  runs: BackupRun[]
}) {
  const router = useRouter()

  // download
  const [downloading, setDownloading] = useState(false)
  const [downloadNote, setDownloadNote] = useState<Note>(null)

  // automatic e-mail backup
  const [enabled, setEnabled] = useState(settings.backup_enabled)
  const [recipients, setRecipients] = useState(settings.backup_recipients)
  const [time, setTime] = useState(settings.backup_time)
  const [host, setHost] = useState(settings.smtp_host ?? '')
  const [port, setPort] = useState(String(settings.smtp_port ?? 587))
  const [secure, setSecure] = useState(!!settings.smtp_secure)
  const [user, setUser] = useState(settings.smtp_user ?? '')
  const [fromName, setFromName] = useState(settings.smtp_from_name ?? '')
  const [password, setPassword] = useState('')

  const [saving, startSave] = useTransition()
  const [testing, startTest] = useTransition()
  const [running, startRun] = useTransition()
  const [saveNote, setSaveNote] = useState<Note>(null)
  const [testNote, setTestNote] = useState<Note>(null)

  const dirty =
    enabled !== settings.backup_enabled ||
    recipients.trim() !== settings.backup_recipients ||
    time !== settings.backup_time ||
    host.trim() !== (settings.smtp_host ?? '') ||
    port !== String(settings.smtp_port ?? 587) ||
    secure !== !!settings.smtp_secure ||
    user.trim() !== (settings.smtp_user ?? '') ||
    fromName.trim() !== (settings.smtp_from_name ?? '') ||
    password !== ''

  const download = async () => {
    setDownloading(true)
    setDownloadNote(null)
    try {
      const res = await fetch('/api/backup/download', { cache: 'no-store' })
      if (!res.ok) {
        const body = await res.json().catch(() => null)
        throw new Error(body?.error ?? 'The backup could not be created.')
      }
      const blob = await res.blob()
      const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? 'backup.zip'
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = name
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
      setDownloadNote({ ok: true, text: `Downloaded ${name} (${Math.max(1, Math.round(blob.size / 1024))} KB). Keep it somewhere safe.` })
      router.refresh()
    } catch (e) {
      setDownloadNote({ ok: false, text: e instanceof Error ? e.message : 'Download failed.' })
    } finally {
      setDownloading(false)
    }
  }

  const save = () =>
    startSave(async () => {
      const r = await saveBackupSettingsAction({
        enabled,
        recipients,
        time,
        smtpHost: host,
        smtpPort: Number(port),
        smtpSecure: secure,
        smtpUser: user,
        fromName,
        password,
      })
      setSaveNote({ ok: r.ok, text: r.message })
      if (r.ok) {
        setPassword('')
        router.refresh()
      }
    })

  const sendTest = () =>
    startTest(async () => {
      const r = await sendTestEmailAction()
      setTestNote({ ok: r.ok, text: r.message })
    })

  const runNow = () =>
    startRun(async () => {
      const r = await runBackupNowAction()
      setTestNote({ ok: r.ok, text: r.message })
      router.refresh()
    })

  const inputClass = 'w-full p-3 sm:p-2.5 text-base sm:text-sm border rounded-lg outline-none focus:ring-2 focus:ring-brand bg-white'

  return (
    <div className="space-y-6">
      {/* 1. Download */}
      <section className="bg-white rounded-xl border shadow-sm p-4 sm:p-6 space-y-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-brand-light text-brand shrink-0">
            <Download className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-bold text-gray-900">Download a backup to this computer</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              One zip file with all items, sales, customers, costs, stores and users. It also has one spreadsheet (CSV) per table that opens in Excel. Nothing is changed or removed.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={download}
            disabled={downloading}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand text-white text-sm font-semibold rounded-lg disabled:opacity-60 hover:bg-brand-hover transition-colors"
          >
            {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {downloading ? 'Preparing…' : 'Download backup'}
          </button>
          <NoteLine note={downloadNote} />
        </div>
      </section>

      {/* 2. E-mail + automatic */}
      <section className="bg-white rounded-xl border shadow-sm p-4 sm:p-6 space-y-5">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-brand-light text-brand shrink-0">
            <Mail className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h2 className="font-bold text-gray-900">Automatic backup by e-mail</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Every day at the time you choose, a backup is sent to the e-mail address(es) below.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
            <span className="text-sm font-medium text-gray-700">{enabled ? 'On' : 'Off'}</span>
            <input
              type="checkbox"
              role="switch"
              checked={enabled}
              onChange={(e) => { setEnabled(e.target.checked) }}
              className="h-5 w-9 appearance-none rounded-full bg-gray-300 checked:bg-brand relative cursor-pointer transition-colors before:content-[''] before:absolute before:top-0.5 before:left-0.5 before:h-4 before:w-4 before:rounded-full before:bg-white before:transition-transform checked:before:translate-x-4"
              aria-label="Automatic backup"
            />
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
          <div>
            <label htmlFor="bk-recipients" className="block text-sm font-medium mb-1">Send the backup to *</label>
            <input
              id="bk-recipients"
              value={recipients}
              onChange={(e) => { setRecipients(e.target.value) }}
              placeholder="owner@example.com, manager@example.com"
              className={inputClass}
              inputMode="email"
            />
            <p className="text-xs text-gray-500 mt-1">Up to 5 addresses, separated by commas.</p>
          </div>
          <div>
            <label htmlFor="bk-time" className="block text-sm font-medium mb-1">Every day at</label>
            <input id="bk-time" type="time" value={time} onChange={(e) => { setTime(e.target.value) }} className={inputClass} />
            <p className="text-xs text-gray-500 mt-1">Ethiopia time</p>
          </div>
        </div>

        <div className="border-t pt-4 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-gray-900">Sending e-mail account</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              The system needs an e-mail account to send from. For Gmail: turn on 2-Step Verification, then create an <b>App password</b> (Google Account → Security → App passwords) and paste it below. The password is stored encrypted and is never shown again.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => { setHost(p.host); setPort(String(p.port)); setSecure(p.secure) }}
                className="px-3 py-1.5 text-xs font-semibold border rounded-full bg-white hover:border-brand hover:text-brand"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_110px]">
            <div>
              <label htmlFor="bk-host" className="block text-sm font-medium mb-1">E-mail server (SMTP host)</label>
              <input id="bk-host" value={host} onChange={(e) => { setHost(e.target.value) }} placeholder="smtp.gmail.com" className={inputClass} autoCapitalize="none" />
            </div>
            <div>
              <label htmlFor="bk-port" className="block text-sm font-medium mb-1">Port</label>
              <input id="bk-port" value={port} onChange={(e) => { setPort(e.target.value.replace(/\D/g, '')) }} inputMode="numeric" className={inputClass} />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={secure} onChange={(e) => { setSecure(e.target.checked) }} className="h-4 w-4 accent-[var(--color-brand)]" />
            Secure connection (turn on for port 465, off for port 587)
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="bk-user" className="block text-sm font-medium mb-1">Sender e-mail address</label>
              <input id="bk-user" value={user} onChange={(e) => { setUser(e.target.value) }} placeholder="company.backup@gmail.com" className={inputClass} autoCapitalize="none" inputMode="email" autoComplete="off" />
            </div>
            <div>
              <label htmlFor="bk-pass" className="block text-sm font-medium mb-1">Password / App password</label>
              <input
                id="bk-pass"
                type="password"
                value={password}
                onChange={(e) => { setPassword(e.target.value) }}
                placeholder={hasPassword ? '•••••••• saved (leave empty to keep)' : 'Paste the app password'}
                className={inputClass}
                autoComplete="new-password"
              />
            </div>
          </div>
          <div>
            <label htmlFor="bk-from" className="block text-sm font-medium mb-1">Sender name (optional)</label>
            <input id="bk-from" value={fromName} onChange={(e) => { setFromName(e.target.value) }} placeholder={settings.company_name} className={inputClass} maxLength={60} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={save}
            disabled={saving || !dirty}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand text-white text-sm font-semibold rounded-lg disabled:opacity-50 hover:bg-brand-hover transition-colors"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save backup settings
          </button>
          <NoteLine note={saveNote} />
        </div>

        <div className="border-t pt-4 space-y-3">
          <p className="text-xs text-gray-500">Save first, then try it out:</p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={sendTest}
              disabled={testing || running || dirty}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border rounded-lg bg-white hover:border-brand hover:text-brand disabled:opacity-50"
            >
              {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Send test e-mail
            </button>
            <button
              type="button"
              onClick={runNow}
              disabled={testing || running || dirty}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border rounded-lg bg-white hover:border-brand hover:text-brand disabled:opacity-50"
            >
              {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
              Back up and e-mail now
            </button>
          </div>
          <NoteLine note={testNote} />
        </div>
      </section>

      {/* 3. History */}
      <section className="bg-white rounded-xl border shadow-sm p-4 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-bold text-gray-900">Recent backups</h2>
          {settings.last_backup_at && (
            <p className={`text-xs ${settings.last_backup_status === 'error' ? 'text-red-600' : 'text-gray-500'}`}>
              Last e-mailed backup: {formatWhen(settings.last_backup_at)} — {settings.last_backup_status === 'error' ? 'failed' : 'OK'}
            </p>
          )}
        </div>
        {runs.length === 0 ? (
          <p className="text-sm text-gray-500">No backups yet.</p>
        ) : (
          <ul className="divide-y">
            {runs.map((r) => (
              <li key={r.id} className="py-2.5 flex items-start gap-3">
                {r.status === 'ok' ? <CheckCircle2 className="h-4 w-4 mt-0.5 text-green-600 shrink-0" /> : <AlertTriangle className="h-4 w-4 mt-0.5 text-red-500 shrink-0" />}
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-gray-900">
                    <span className="font-semibold">{KIND_LABEL[r.kind] ?? r.kind}</span>
                    <span className="text-gray-500"> · {formatWhen(r.created_at)}</span>
                  </p>
                  {r.message && <p className="text-xs text-gray-500 break-words">{r.message}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
