// src/app/(dashboard)/settings/page.tsx
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Palette, ScrollText, DatabaseBackup, Globe } from 'lucide-react'
import { requireSettingsAccess } from '@/lib/access'
import { getAppSettings } from '@/lib/settings'
import { getSiteContentFresh } from '@/lib/siteData'
import { createAdminClient } from '@/utils/supabase/admin'
import BrandingForm from './BrandingForm'
import BackupForm, { type BackupRun } from './BackupForm'
import LogsPanel from './LogsPanel'
import WebsiteForm from './WebsiteForm'

export const revalidate = 0

type Tab = 'branding' | 'website' | 'logs' | 'backup'
const TABS: { key: Tab; label: string; icon: typeof Palette }[] = [
  { key: 'branding', label: 'Branding', icon: Palette },
  { key: 'website', label: 'Website', icon: Globe },
  { key: 'logs', label: 'Activity Log', icon: ScrollText },
  { key: 'backup', label: 'Backup', icon: DatabaseBackup },
]

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; page?: string; q?: string; cat?: string }>
}) {
  const access = await requireSettingsAccess()
  if (!access.ok) redirect('/')

  const sp = await searchParams
  const tab: Tab = sp.tab === 'logs' || sp.tab === 'backup' || sp.tab === 'website' ? sp.tab : 'branding'
  const settings = await getAppSettings()

  const site = tab === 'website' ? await getSiteContentFresh() : null

  let backupRuns: BackupRun[] = []
  let hasPassword = false
  if (tab === 'backup') {
    const admin = createAdminClient()
    const [runs, pw] = await Promise.all([
      admin.from('backup_runs').select('id, created_at, kind, status, size_bytes, message').order('created_at', { ascending: false }).limit(8),
      admin.rpc('has_smtp_password'),
    ])
    backupRuns = (runs.data ?? []) as BackupRun[]
    hasPassword = pw.data === true
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500 mt-1">Branding, public website, activity log and backups.</p>
      </div>

      <nav className="flex gap-2 overflow-x-auto pb-1" aria-label="Settings sections">
        {TABS.map(({ key, label, icon: Icon }) => (
          <Link
            key={key}
            href={`/settings?tab=${key}`}
            aria-current={tab === key ? 'page' : undefined}
            className={`shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold border transition-colors ${
              tab === key
                ? 'bg-brand text-white border-brand shadow-sm'
                : 'bg-white text-gray-600 border-gray-200 hover:border-brand hover:text-brand'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </Link>
        ))}
      </nav>

      {tab === 'branding' && <BrandingForm settings={settings} />}
      {tab === 'website' && site && <WebsiteForm initial={site.content} available={site.available} />}
      {tab === 'logs' && <LogsPanel retentionDays={settings.log_retention_days} page={sp.page} q={sp.q} cat={sp.cat} />}
      {tab === 'backup' && <BackupForm settings={settings} hasPassword={hasPassword} runs={backupRuns} />}
    </div>
  )
}
