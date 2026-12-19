// src/app/(dashboard)/settings/EnquiryList.tsx
'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Building2, Check, Mail, Package, Phone, RotateCcw, Trash2 } from 'lucide-react'
import { ENQUIRY_LABELS, type EnquiryKind } from '@/app/site/enquiryTypes'
import { deleteEnquiryAction, setEnquiryStatusAction } from './enquiryAdminActions'

export interface EnquiryRow {
  id: string
  created_at: string
  kind: EnquiryKind
  name: string
  company: string | null
  email: string | null
  phone: string | null
  product: string | null
  quantity: string | null
  message: string
  status: 'new' | 'handled'
  notify_error: string | null
}

const KIND_STYLE: Record<EnquiryKind, string> = {
  quote: 'bg-blue-50 text-blue-700',
  bulk: 'bg-amber-50 text-amber-800',
  distributor: 'bg-green-50 text-green-700',
  general: 'bg-gray-100 text-gray-700',
}

function when(iso: string) {
  try {
    return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Addis_Ababa' }).format(new Date(iso))
  } catch {
    return iso
  }
}

export default function EnquiryList({ rows }: { rows: EnquiryRow[] }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [note, setNote] = useState<string | null>(null)

  const run = (fn: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const r = await fn()
      setNote(r.message)
      if (r.ok) router.refresh()
    })

  return (
    <div className="space-y-3">
      <p role="status" className="min-h-5 text-sm text-gray-600">
        {note}
      </p>
      {rows.map((e) => (
        <article key={e.id} className={`rounded-xl border bg-white p-4 shadow-sm sm:p-5 ${e.status === 'new' ? 'border-l-4 border-l-brand' : ''}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold text-gray-900">{e.name}</h3>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${KIND_STYLE[e.kind]}`}>{ENQUIRY_LABELS[e.kind].label}</span>
                {e.status === 'new' ? (
                  <span className="rounded-full bg-brand-light px-2.5 py-0.5 text-xs font-semibold text-brand-hover">New</span>
                ) : (
                  <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold text-gray-500">Handled</span>
                )}
              </div>
              <p className="mt-1 text-xs text-gray-500">{when(e.created_at)}</p>
            </div>
            <div className="flex gap-2">
              {e.status === 'new' ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => run(() => setEnquiryStatusAction(e.id, 'handled'))}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold text-green-700 hover:bg-green-50 disabled:opacity-50"
                >
                  <Check className="h-4 w-4" /> Mark handled
                </button>
              ) : (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => run(() => setEnquiryStatusAction(e.id, 'new'))}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                >
                  <RotateCcw className="h-4 w-4" /> Reopen
                </button>
              )}
              <button
                type="button"
                aria-label={`Delete enquiry from ${e.name}`}
                disabled={pending}
                onClick={() => {
                  if (window.confirm(`Delete the enquiry from ${e.name}? This cannot be undone.`)) run(() => deleteEnquiryAction(e.id))
                }}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-red-100 text-red-600 hover:bg-red-50 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 text-sm text-gray-700">
            {e.company && (
              <div className="inline-flex items-center gap-1.5">
                <Building2 className="h-4 w-4 text-gray-400" />
                <dt className="sr-only">Company</dt>
                <dd>{e.company}</dd>
              </div>
            )}
            {e.phone && (
              <div className="inline-flex items-center gap-1.5">
                <Phone className="h-4 w-4 text-gray-400" />
                <dt className="sr-only">Phone</dt>
                <dd>
                  <a className="font-medium text-brand-hover hover:underline" href={`tel:${e.phone.replace(/[^\d+]/g, '')}`}>
                    {e.phone}
                  </a>
                </dd>
              </div>
            )}
            {e.email && (
              <div className="inline-flex items-center gap-1.5">
                <Mail className="h-4 w-4 text-gray-400" />
                <dt className="sr-only">E-mail</dt>
                <dd>
                  <a className="break-all font-medium text-brand-hover hover:underline" href={`mailto:${e.email}`}>
                    {e.email}
                  </a>
                </dd>
              </div>
            )}
            {(e.product || e.quantity) && (
              <div className="inline-flex items-center gap-1.5">
                <Package className="h-4 w-4 text-gray-400" />
                <dt className="sr-only">Product</dt>
                <dd>
                  {[e.product, e.quantity].filter(Boolean).join(' · ')}
                </dd>
              </div>
            )}
          </dl>

          <p className="mt-3 whitespace-pre-wrap break-words rounded-lg bg-gray-50 p-3 text-sm text-gray-800">{e.message}</p>
          {e.notify_error && <p className="mt-2 text-xs text-amber-700">E-mail alert not sent: {e.notify_error}</p>}
        </article>
      ))}
    </div>
  )
}
