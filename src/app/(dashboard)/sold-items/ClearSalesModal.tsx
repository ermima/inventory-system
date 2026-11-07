// src/app/(dashboard)/sold-items/ClearSalesModal.tsx
'use client'

import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Search, X } from 'lucide-react'
import { formatETB } from '@/utils/formatters'
import { getSaleBreakdown } from './paymentUtils'
import { clearSalesAction } from './clearActions'
import type { SaleRecord } from './SoldItemsClient'

type Scope = 'selected' | 'before' | 'all'

const CONFIRM_WORD = 'DELETE'
const customerKey = (s: SaleRecord) => s.customers?.id || 'WALK_IN'

interface ClearSalesModalProps {
  sales: SaleRecord[]
  onClose: () => void
  /** removedIds = ids that were deleted, or null when ALL sales were cleared */
  onCleared: (removedIds: string[] | null, deleted: number, restored: number) => void
}

export default function ClearSalesModal({ sales, onClose, onCleared }: ClearSalesModalProps) {
  const [scope, setScope] = useState<Scope>('selected')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [customerSearch, setCustomerSearch] = useState('')
  const [beforeDate, setBeforeDate] = useState('')
  const [restoreStock, setRestoreStock] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, isSubmitting])

  // Customers that have receipts (for the "selected customers" scope)
  const customers = useMemo(() => {
    const map = new Map<string, { id: string; name: string; phone: string; count: number; total: number }>()
    sales.forEach((s) => {
      const id = customerKey(s)
      const entry = map.get(id) ?? {
        id,
        name: s.customers?.name || 'Walk-in Customers',
        phone: s.customers?.phone || '',
        count: 0,
        total: 0,
      }
      entry.count += 1
      entry.total += Number(s.total_amount) || 0
      map.set(id, entry)
    })
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name))
  }, [sales])

  const shownCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase()
    if (!q) return customers
    return customers.filter((c) => c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q))
  }, [customers, customerSearch])

  // Exactly the receipts that will be deleted
  const targetSales = useMemo(() => {
    if (scope === 'all') return sales
    if (scope === 'selected') return sales.filter((s) => selected.has(customerKey(s)))
    if (!beforeDate) return []
    const cutoff = new Date(`${beforeDate}T00:00:00`)
    if (Number.isNaN(cutoff.getTime())) return []
    return sales.filter((s) => new Date(s.created_at) < cutoff)
  }, [scope, sales, selected, beforeDate])

  const stats = useMemo(() => {
    let total = 0
    let owed = 0
    let unpaid = 0
    targetSales.forEach((s) => {
      const b = getSaleBreakdown(s)
      total += b.total
      owed += b.owed
      if (b.owed > 0) unpaid += 1
    })
    return { count: targetSales.length, total, owed, unpaid }
  }, [targetSales])

  const confirmed = confirmText.trim().toUpperCase() === CONFIRM_WORD
  const canSubmit = stats.count > 0 && confirmed && !isSubmitting

  function changeScope(next: Scope) {
    setScope(next)
    setConfirmText('')
    setError('')
  }

  function toggleCustomer(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
    setConfirmText('')
  }

  async function handleSubmit() {
    if (!canSubmit) return
    setIsSubmitting(true)
    setError('')

    try {
      const ids = scope === 'all' ? null : targetSales.map((s) => s.id)
      const res = await clearSalesAction({ saleIds: ids, restoreStock })

      if (res.error) {
        setError(res.error)
        return
      }
      onCleared(ids, res.deleted ?? stats.count, res.restored ?? 0)
    } catch {
      setError('Network error. Nothing was deleted.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const scopes: { value: Scope; title: string; hint: string }[] = [
    { value: 'selected', title: 'Selected customers', hint: 'Delete every receipt of the customers you tick.' },
    { value: 'before', title: 'Older than a date', hint: 'Delete all receipts before a date you choose.' },
    { value: 'all', title: 'All sales', hint: 'Delete the entire sales ledger.' },
  ]

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[120] flex items-center justify-center p-0 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Clear sales"
        className="bg-white sm:rounded-2xl shadow-2xl w-full max-w-2xl h-[100dvh] sm:h-auto sm:max-h-[92vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-red-100 bg-red-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="bg-red-100 text-red-600 p-2.5 rounded-xl shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-gray-900 text-base sm:text-lg">Clear Sales</h3>
              <p className="text-xs text-red-700">Administrator only. This permanently deletes receipts.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close"
            className="text-gray-400 hover:text-gray-700 bg-white border border-gray-200 p-2 rounded-xl shadow-sm disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {/* 1. Scope */}
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wide text-gray-500 mb-2">1. What do you want to clear?</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {scopes.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => changeScope(s.value)}
                  className={`text-left rounded-xl border p-3 transition-colors ${
                    scope === s.value
                      ? 'border-red-400 bg-red-50 ring-1 ring-red-300'
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                >
                  <p className="text-sm font-bold text-gray-900">{s.title}</p>
                  <p className="text-[11px] text-gray-500 mt-0.5 leading-snug">{s.hint}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Scope controls */}
          {scope === 'selected' && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Search customer..."
                    className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:border-brand"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelected((prev) => new Set([...prev, ...shownCustomers.map((c) => c.id)]))
                    setConfirmText('')
                  }}
                  className="text-xs font-bold text-brand bg-brand/10 px-3 py-2 rounded-lg whitespace-nowrap"
                >
                  Select shown
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelected(new Set())
                    setConfirmText('')
                  }}
                  className="text-xs font-bold text-gray-600 bg-gray-100 px-3 py-2 rounded-lg whitespace-nowrap"
                >
                  Clear
                </button>
              </div>

              <div className="max-h-52 overflow-y-auto rounded-xl border border-gray-200 divide-y divide-gray-100">
                {shownCustomers.length === 0 ? (
                  <p className="p-4 text-center text-sm text-gray-500">No customers found.</p>
                ) : (
                  shownCustomers.map((c) => (
                    <label
                      key={c.id}
                      className="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-gray-50"
                    >
                      <input
                        type="checkbox"
                        checked={selected.has(c.id)}
                        onChange={() => toggleCustomer(c.id)}
                        className="h-4 w-4 rounded border-gray-300"
                      />
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-bold text-gray-900 truncate">{c.name}</span>
                        <span className="block text-[11px] text-gray-400 font-mono">{c.phone}</span>
                      </span>
                      <span className="text-right shrink-0">
                        <span className="block text-xs font-bold text-gray-700">{formatETB(c.total)}</span>
                        <span className="block text-[11px] text-gray-400">
                          {c.count} receipt{c.count === 1 ? '' : 's'}
                        </span>
                      </span>
                    </label>
                  ))
                )}
              </div>
            </div>
          )}

          {scope === 'before' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Delete receipts dated before
              </label>
              <input
                type="date"
                value={beforeDate}
                onChange={(e) => {
                  setBeforeDate(e.target.value)
                  setConfirmText('')
                }}
                className="w-full sm:w-60 p-2 border border-gray-300 rounded-lg outline-none focus:border-brand"
              />
              <p className="text-[11px] text-gray-500 mt-1">Receipts from the chosen day itself are kept.</p>
            </div>
          )}

          {/* 2. Summary */}
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wide text-gray-500 mb-2">2. This will delete</p>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5">
                <p className="text-[10px] font-extrabold uppercase text-gray-500">Receipts</p>
                <p className="text-lg font-black text-gray-900 tabular-nums">{stats.count}</p>
              </div>
              <div className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5">
                <p className="text-[10px] font-extrabold uppercase text-gray-500">Total value</p>
                <p className="text-lg font-black text-gray-900 tabular-nums">{formatETB(stats.total)}</p>
              </div>
            </div>

            {stats.owed > 0 && (
              <div className="mt-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                <strong>{formatETB(stats.owed)}</strong> of unpaid credit ({stats.unpaid} receipt
                {stats.unpaid === 1 ? '' : 's'}) is included. After clearing, customers' debts for these receipts
                will no longer be recorded.
              </div>
            )}
          </div>

          {/* 3. Stock */}
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wide text-gray-500 mb-2">3. Inventory stock</p>
            <label className="flex items-start gap-3 rounded-xl border border-gray-200 p-3 cursor-pointer hover:bg-gray-50">
              <input
                type="checkbox"
                checked={restoreStock}
                onChange={(e) => setRestoreStock(e.target.checked)}
                className="h-4 w-4 mt-0.5 rounded border-gray-300"
              />
              <span>
                <span className="block text-sm font-bold text-gray-900">Return the sold quantities to inventory</span>
                <span className="block text-[11px] text-gray-500 leading-snug mt-0.5">
                  Tick this for mistakes or test sales, so the items go back into stock. Leave it unticked when you are
                  only cleaning old history: those goods were really sold, so stock should stay as it is.
                </span>
              </span>
            </label>
          </div>

          {/* 4. Confirm */}
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wide text-gray-500 mb-2">
              4. Type {CONFIRM_WORD} to confirm
            </p>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={CONFIRM_WORD}
              autoComplete="off"
              className="w-full p-2.5 border border-gray-300 rounded-lg outline-none focus:border-red-400 font-mono tracking-widest"
            />
          </div>

          {error && (
            <div role="alert" className="p-3 bg-red-50 text-red-700 text-sm rounded-lg border border-red-100">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-t border-gray-200 bg-white shrink-0 flex justify-end gap-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-5 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors font-medium disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isSubmitting ? 'Deleting...' : `Delete ${stats.count} receipt${stats.count === 1 ? '' : 's'}`}
          </button>
        </div>
      </div>
    </div>
  )
}