// src/app/(dashboard)/settings/EnquiriesPanel.tsx
import Link from 'next/link'
import { Inbox } from 'lucide-react'
import { createAdminClient } from '@/utils/supabase/admin'
import EnquiryList, { type EnquiryRow } from './EnquiryList'

const LIMIT = 100

export default async function EnquiriesPanel({ show }: { show: 'new' | 'all' }) {
  let rows: EnquiryRow[] = []
  let problem: string | null = null
  try {
    let q = createAdminClient()
      .from('site_enquiries')
      .select('id, created_at, kind, name, company, email, phone, product, quantity, message, status, notify_error')
      .order('created_at', { ascending: false })
      .limit(LIMIT)
    if (show === 'new') q = q.eq('status', 'new')
    const { data, error } = await q.abortSignal(AbortSignal.timeout(6000)).retry(false)
    if (error) problem = error.message
    else rows = (data ?? []) as EnquiryRow[]
  } catch (e) {
    problem = e instanceof Error ? e.message : 'The database did not answer.'
  }

  const tab = (key: 'new' | 'all', label: string) => (
    <Link
      href={`/settings?tab=enquiries${key === 'all' ? '&show=all' : ''}`}
      aria-current={show === key ? 'page' : undefined}
      className={`rounded-lg border px-3 py-1.5 text-sm font-semibold ${show === key ? 'border-brand bg-brand-light text-brand-hover' : 'bg-white text-gray-600 hover:border-brand'}`}
    >
      {label}
    </Link>
  )

  return (
    <div className="space-y-4">
      <div className="rounded-xl border bg-white p-4 text-sm text-gray-600 shadow-sm">
        Quote requests, bulk-order and distributor enquiries sent from the public website. Phone numbers and e-mail addresses are links: tap to call or reply.
        An e-mail alert is also sent when the e-mail settings in <b>Backup</b> are filled in.
      </div>

      {problem && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          The enquiries table is not ready in the database yet, so website enquiries cannot be saved. Run <b>sql/008_site_enquiries.sql</b> in Supabase.
          <span className="mt-1 block text-xs opacity-70">{problem}</span>
        </div>
      )}

      <div className="flex gap-2">
        {tab('new', 'New')}
        {tab('all', 'All')}
      </div>

      {!problem && rows.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed bg-white p-10 text-center text-gray-500">
          <Inbox className="h-8 w-8 text-gray-300" />
          <p className="text-sm font-medium">{show === 'new' ? 'No new enquiries.' : 'No enquiries yet.'}</p>
        </div>
      ) : (
        <EnquiryList rows={rows} />
      )}
      {rows.length >= LIMIT && <p className="text-xs text-gray-500">Showing the latest {LIMIT} enquiries.</p>}
    </div>
  )
}
