// src/app/(dashboard)/settings/LogsPanel.tsx
import Link from 'next/link'
import { ChevronLeft, ChevronRight, Search, ShieldAlert } from 'lucide-react'
import { createAdminClient } from '@/utils/supabase/admin'
import { ACTIVITY_CATEGORIES, actionLabel, categoryOf, formatLogTime, isProblem } from '@/lib/activityLabels'
import LogRetention from './LogRetention'

const PAGE_SIZE = 50

interface LogRow {
  id: number
  created_at: string
  user_email: string | null
  user_role: string | null
  action: string
  summary: string | null
  ip: string | null
}

export default async function LogsPanel({
  retentionDays,
  page,
  q,
  cat,
}: {
  retentionDays: number
  page?: string
  q?: string
  cat?: string
}) {
  const admin = createAdminClient()

  // Old logs are removed here too, so they are gone even if nobody set up the daily job.
  await admin.rpc('prune_activity_logs')

  const pageNumber = Math.max(1, Math.floor(Number(page)) || 1)
  const from = (pageNumber - 1) * PAGE_SIZE
  const search = (q ?? '').replace(/[,()%*\\]/g, ' ').trim().slice(0, 80)
  const category = ACTIVITY_CATEGORIES.find((c) => c.key === cat)

  let query = admin
    .from('activity_logs')
    .select('id, created_at, user_email, user_role, action, summary, ip', { count: 'exact' })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(from, from + PAGE_SIZE - 1)

  if (category) query = query.or(category.prefixes.map((p) => `action.like.${p}.%`).join(','))
  if (search) query = query.or(`user_email.ilike.%${search}%,summary.ilike.%${search}%,action.ilike.%${search}%`)

  const { data, count, error } = await query
  const rows = (data ?? []) as LogRow[]
  const total = count ?? 0
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const link = (p: number) => {
    const params = new URLSearchParams({ tab: 'logs' })
    if (search) params.set('q', search)
    if (category) params.set('cat', category.key)
    if (p > 1) params.set('page', String(p))
    return `/settings?${params.toString()}`
  }

  return (
    <div className="space-y-4">
      <LogRetention days={retentionDays} />

      <form method="get" className="bg-white p-3 sm:p-4 rounded-xl border shadow-sm flex flex-col sm:flex-row gap-3">
        <input type="hidden" name="tab" value="logs" />
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            name="q"
            defaultValue={search}
            placeholder="Search by person, action or detail…"
            className="w-full pl-9 pr-3 py-2.5 text-sm border rounded-lg outline-none focus:ring-2 focus:ring-brand"
          />
        </div>
        <select
          name="cat"
          defaultValue={category?.key ?? ''}
          className="px-3 py-2.5 text-sm border rounded-lg bg-white outline-none focus:ring-2 focus:ring-brand"
          aria-label="Filter by type"
        >
          <option value="">All activity</option>
          {ACTIVITY_CATEGORIES.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
        <button type="submit" className="px-5 py-2.5 bg-brand text-white text-sm font-semibold rounded-lg hover:bg-brand-hover transition-colors">
          Search
        </button>
      </form>

      {error && (
        <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">
          The activity log could not be loaded: {error.message}
        </div>
      )}

      <p className="text-xs text-gray-500">
        {total === 0 ? 'No activity found.' : `Showing ${from + 1}–${from + rows.length} of ${total}`} · times are Ethiopia time
      </p>

      {/* Phones: cards */}
      <div className="md:hidden space-y-2">
        {rows.map((r) => {
          const c = categoryOf(r.action)
          const bad = isProblem(r.action, r.summary)
          return (
            <div key={r.id} className={`bg-white rounded-xl border shadow-sm p-3 ${bad ? 'border-red-200' : ''}`}>
              <div className="flex items-center justify-between gap-2">
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${bad ? 'bg-red-50 text-red-700 border-red-100' : (c?.badge ?? 'bg-gray-100 text-gray-700 border-gray-200')}`}>
                  {actionLabel(r.action)}
                </span>
                <span className="text-[11px] text-gray-500">{formatLogTime(r.created_at)}</span>
              </div>
              {r.summary && <p className="mt-2 text-sm text-gray-900 break-words">{r.summary}</p>}
              <p className="mt-1 text-xs text-gray-500 break-all">
                {r.user_email ?? 'Unknown'} {r.user_role ? `· ${r.user_role}` : ''}
              </p>
            </div>
          )
        })}
      </div>

      {/* Larger screens: table */}
      <div className="hidden md:block bg-white rounded-xl border shadow-sm overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="px-4 py-3 font-semibold whitespace-nowrap">Time</th>
              <th className="px-4 py-3 font-semibold">Who</th>
              <th className="px-4 py-3 font-semibold">Action</th>
              <th className="px-4 py-3 font-semibold">What happened</th>
              <th className="px-4 py-3 font-semibold whitespace-nowrap">IP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-gray-500">
                  Nothing to show yet. Activity appears here as people use the system.
                </td>
              </tr>
            )}
            {rows.map((r) => {
              const c = categoryOf(r.action)
              const bad = isProblem(r.action, r.summary)
              return (
                <tr key={r.id} className={bad ? 'bg-red-50/40' : 'hover:bg-gray-50'}>
                  <td className="px-4 py-3 whitespace-nowrap text-gray-600">{formatLogTime(r.created_at)}</td>
                  <td className="px-4 py-3">
                    <p className="text-gray-900 break-all">{r.user_email ?? 'Unknown'}</p>
                    {r.user_role && <p className="text-[11px] font-bold text-brand tracking-wide">{r.user_role}</p>}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${bad ? 'bg-red-50 text-red-700 border-red-100' : (c?.badge ?? 'bg-gray-100 text-gray-700 border-gray-200')}`}>
                      {actionLabel(r.action)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-800 break-words max-w-md">
                    {bad && <ShieldAlert className="inline h-4 w-4 mr-1 text-red-500 -mt-0.5" />}
                    {r.summary ?? '—'}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-gray-500 text-xs">{r.ip ?? '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {lastPage > 1 && (
        <div className="flex items-center justify-between">
          {pageNumber > 1 ? (
            <Link href={link(pageNumber - 1)} className="inline-flex items-center gap-1 px-3 py-2 text-sm border rounded-lg bg-white hover:border-brand hover:text-brand">
              <ChevronLeft className="h-4 w-4" /> Newer
            </Link>
          ) : (
            <span />
          )}
          <span className="text-xs text-gray-500">
            Page {pageNumber} of {lastPage}
          </span>
          {pageNumber < lastPage ? (
            <Link href={link(pageNumber + 1)} className="inline-flex items-center gap-1 px-3 py-2 text-sm border rounded-lg bg-white hover:border-brand hover:text-brand">
              Older <ChevronRight className="h-4 w-4" />
            </Link>
          ) : (
            <span />
          )}
        </div>
      )}
    </div>
  )
}
