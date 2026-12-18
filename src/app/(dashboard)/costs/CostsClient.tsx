// src/app/(dashboard)/costs/CostsClient.tsx
'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { DailyCost } from '@/types/database'
import { formatETB, formatDate } from '@/utils/formatters'
import { Wallet, Plus, Trash2, AlertTriangle, ArrowLeft, Check } from 'lucide-react'
import ConfirmModal from '@/components/ConfirmModal'
import { addCost, deleteCost } from './actions'

type Step = 'form' | 'confirm'

// The reasons offered in the dropdown. The chosen reason is saved as plain text in
// daily_costs.reason, exactly like before, so no database change is needed.
// "Others" lets the user type any other reason; it is saved as the typed text.
const PRESET_REASONS = ['ተመላሽ', 'ለባጃጅ', 'ለጀሪካ', 'Zola', 'Solomon', 'Tg'] as const
const OTHER = 'OTHER'

type CostFilter = 'ALL' | (typeof PRESET_REASONS)[number] | typeof OTHER

// Which filter bucket a saved expense belongs to: one of the presets (exact match),
// otherwise "Others" (this also covers all older, free-typed expenses).
const costTypeOf = (c: DailyCost): CostFilter => {
  const reason = (c.reason ?? '').trim()
  return (PRESET_REASONS as readonly string[]).includes(reason) ? (reason as CostFilter) : OTHER
}

export default function CostsClient({ initialCosts, isAdmin }: { initialCosts: DailyCost[], isAdmin: boolean }) {
  const router = useRouter()
  const [costs, setCosts] = useState<DailyCost[]>(initialCosts)
  const [pageError, setPageError] = useState('')
  const [filter, setFilter] = useState<CostFilter>('ALL')

  // Add-expense modal state
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [step, setStep] = useState<Step>('form')
  const [amount, setAmount] = useState('')
  const [reasonType, setReasonType] = useState('') // '' | a preset | OTHER
  const [otherReason, setOtherReason] = useState('') // typed text when reasonType is OTHER
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  // Delete modal state
  const [itemToDelete, setItemToDelete] = useState<string | null>(null)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)

  // Keep the list in sync after router.refresh() brings fresh server data
  useEffect(() => {
    setCosts(initialCosts)
  }, [initialCosts])

  const parsedAmount = parseFloat(amount)
  const finalReason = reasonType === OTHER ? otherReason.trim() : reasonType

  const openModal = () => {
    setAmount('')
    setReasonType('')
    setOtherReason('')
    setError('')
    setStep('form')
    setIsModalOpen(true)
  }

  const closeModal = () => {
    if (isSubmitting) return
    setIsModalOpen(false)
    setStep('form')
    setError('')
  }

  // Step 1: validate the form, then ask the user to confirm the amount
  const handleReview = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!Number.isFinite(parsedAmount) || parsedAmount < 1) {
      setError('Please enter a valid amount of at least 1 ETB.')
      return
    }
    if (!reasonType) {
      setError('Please select a reason.')
      return
    }
    if (!finalReason) {
      setError('Please type the reason / description.')
      return
    }
    setError('')
    setStep('confirm')
  }

  // Step 2: user confirmed -> actually save
  const handleConfirmSave = async () => {
    setIsSubmitting(true)
    setError('')
    try {
      const formData = new FormData()
      formData.set('amount', parsedAmount.toFixed(2))
      formData.set('reason', finalReason)

      const result = await addCost(formData)
      if (result.error) {
        setError(result.error)
        setStep('form')
        return
      }

      setIsModalOpen(false)
      setStep('form')
      router.refresh()
    } catch {
      setError('Something went wrong. Please try again.')
      setStep('form')
    } finally {
      setIsSubmitting(false)
    }
  }

  const askDelete = (id: string) => {
    setItemToDelete(id)
    setIsDeleteModalOpen(true)
  }

  const confirmDelete = async () => {
    if (!itemToDelete) return
    const result = await deleteCost(itemToDelete)
    if (result?.error) {
      setPageError(result.error)
    } else {
      setPageError('')
      setCosts(prev => prev.filter(c => c.id !== itemToDelete))
    }
    setIsDeleteModalOpen(false)
    setItemToDelete(null)
  }

  const visibleCosts = useMemo(
    () => (filter === 'ALL' ? costs : costs.filter(c => costTypeOf(c) === filter)),
    [costs, filter],
  )

  const filterCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: costs.length, [OTHER]: 0 }
    PRESET_REASONS.forEach(r => { counts[r] = 0 })
    costs.forEach(c => { counts[costTypeOf(c)] += 1 })
    return counts
  }, [costs])

  const filterChips: { key: CostFilter; label: string }[] = [
    { key: 'ALL', label: 'All' },
    ...PRESET_REASONS.map(r => ({ key: r as CostFilter, label: r })),
    { key: OTHER, label: 'Others' },
  ]

  const totalCosts = visibleCosts.reduce((sum, c) => sum + Number(c.amount), 0)
  const totalLabel =
    filter === 'ALL' ? 'Total Expenses Recorded' : `Total · ${filter === OTHER ? 'Others' : filter}`
  const emptyMessage = costs.length === 0 ? 'No expenses recorded yet.' : 'No expenses match this filter.'

  return (
    <div className="space-y-4 sm:space-y-6">
      <ConfirmModal
        isOpen={isDeleteModalOpen}
        title="Delete Expense"
        message="Are you sure you want to delete this expense record?"
        confirmText="Delete"
        type="danger"
        onConfirm={confirmDelete}
        onCancel={() => setIsDeleteModalOpen(false)}
      />

      {pageError && (
        <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">{pageError}</div>
      )}

      {/* Summary bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-white p-4 rounded-xl border shadow-sm">
        <div>
          <p className="text-xs text-gray-500 font-semibold uppercase">{totalLabel}</p>
          <p className="text-xl sm:text-2xl font-bold text-red-600 break-words">{formatETB(totalCosts)}</p>
        </div>
        <button
          onClick={openModal}
          className="w-full sm:w-auto bg-brand text-white px-4 py-3 sm:py-2 rounded-lg font-medium flex items-center justify-center"
        >
          <Plus className="w-4 h-4 mr-2" /> Log Expense
        </button>
      </div>

      {/* Filter by expense type (managers / admins) */}
      {isAdmin && (
        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter expenses by type">
          {filterChips.map(chip => (
            <button
              key={chip.key}
              type="button"
              onClick={() => setFilter(chip.key)}
              aria-pressed={filter === chip.key}
              className={`shrink-0 whitespace-nowrap px-3 py-2 rounded-full text-xs font-bold border transition-colors ${
                filter === chip.key
                  ? 'bg-brand text-white border-brand'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-brand hover:text-brand'
              }`}
            >
              {chip.label} <span className="opacity-70">{filterCounts[chip.key]}</span>
            </button>
          ))}
        </div>
      )}

      {/* Mobile: card list */}
      <div className="md:hidden space-y-3">
        {visibleCosts.length === 0 && (
          <div className="bg-white rounded-xl border shadow-sm p-8 text-center text-sm text-gray-500">
            {emptyMessage}
          </div>
        )}
        {visibleCosts.map(cost => (
          <div key={cost.id} className="bg-white rounded-xl border shadow-sm p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-gray-500">{formatDate(cost.created_at)}</p>
                <p className="mt-1 font-medium text-gray-900 break-words">{cost.reason}</p>
              </div>
              <p className="shrink-0 font-bold text-red-600">{formatETB(cost.amount)}</p>
            </div>
            {isAdmin && (
              <div className="mt-3 pt-3 border-t flex items-center justify-between gap-3">
                <p className="text-xs text-gray-500 truncate">
                  <span className="font-semibold">By:</span> {cost.user_email || 'Unknown'}
                </p>
                <button
                  onClick={() => askDelete(cost.id)}
                  className="shrink-0 p-2 -m-2 text-red-500"
                  aria-label="Delete expense"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Tablet / desktop: table */}
      <div className="hidden md:block bg-white rounded-xl border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-4 lg:px-6 py-4 font-semibold whitespace-nowrap">Date</th>
                <th className="px-4 lg:px-6 py-4 font-semibold">Reason / Description</th>
                {isAdmin && <th className="px-4 lg:px-6 py-4 font-semibold whitespace-nowrap">Registered By (Staff)</th>}
                <th className="px-4 lg:px-6 py-4 font-semibold text-right">Amount</th>
                {isAdmin && <th className="px-4 lg:px-6 py-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {visibleCosts.length === 0 && (
                <tr>
                  <td colSpan={isAdmin ? 5 : 3} className="px-6 py-10 text-center text-gray-500">
                    {emptyMessage}
                  </td>
                </tr>
              )}
              {visibleCosts.map(cost => (
                <tr key={cost.id} className="hover:bg-gray-50">
                  <td className="px-4 lg:px-6 py-4 whitespace-nowrap">{formatDate(cost.created_at)}</td>
                  <td className="px-4 lg:px-6 py-4 font-medium text-gray-900 break-words max-w-xs lg:max-w-md">{cost.reason}</td>
                  {isAdmin && <td className="px-4 lg:px-6 py-4 text-gray-500 break-all">{cost.user_email || 'Unknown'}</td>}
                  <td className="px-4 lg:px-6 py-4 text-right font-bold text-red-600 whitespace-nowrap">{formatETB(cost.amount)}</td>
                  {isAdmin && (
                    <td className="px-4 lg:px-6 py-4 text-right">
                      <button onClick={() => askDelete(cost.id)} className="text-red-500" aria-label="Delete expense">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add expense modal (bottom sheet on mobile, centered dialog on larger screens) */}
      {isModalOpen && (
        <div
          className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 sm:p-4"
          onClick={closeModal}
        >
          <div
            className="bg-white shadow-xl w-full sm:max-w-md rounded-t-2xl sm:rounded-xl overflow-hidden max-h-[92vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className="px-4 sm:px-6 py-4 border-b bg-gray-50 flex items-center justify-between shrink-0">
              <h3 className="font-bold flex items-center">
                <Wallet className="w-5 h-5 mr-2 text-brand" />
                {step === 'form' ? 'Log Daily Expense' : 'Confirm Expense'}
              </h3>
              <button
                onClick={closeModal}
                disabled={isSubmitting}
                className="text-gray-400 text-2xl leading-none px-2"
                aria-label="Close"
              >
                &times;
              </button>
            </div>

            {step === 'form' ? (
              <form onSubmit={handleReview} className="p-4 sm:p-6 space-y-4 overflow-y-auto">
                {error && <div className="p-3 bg-red-50 text-red-500 text-sm rounded-lg">{error}</div>}
                <div>
                  <label className="block text-sm font-medium mb-1">Expense Amount (ETB) *</label>
                  <input
                    required
                    name="amount"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="1"
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                    placeholder="e.g. 150.00"
                    className="w-full p-3 sm:p-2.5 text-base sm:text-sm border rounded-lg outline-none focus:ring-2 focus:ring-brand"
                  />
                </div>
                <div>
                  <label htmlFor="cost-reason-type" className="block text-sm font-medium mb-1">Reason / Description *</label>
                  <select
                    id="cost-reason-type"
                    required
                    name="reasonType"
                    value={reasonType}
                    onChange={e => setReasonType(e.target.value)}
                    className="w-full p-3 sm:p-2.5 text-base sm:text-sm border rounded-lg outline-none focus:ring-2 focus:ring-brand bg-white"
                  >
                    <option value="">Select a reason…</option>
                    {PRESET_REASONS.map(r => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                    <option value={OTHER}>Others (type it manually)</option>
                  </select>
                  {reasonType === OTHER && (
                    <textarea
                      required
                      autoFocus
                      name="reason"
                      rows={3}
                      value={otherReason}
                      onChange={e => setOtherReason(e.target.value)}
                      placeholder="Type the reason, e.g. lunch, repair, etc."
                      className="mt-2 w-full p-3 sm:p-2.5 text-base sm:text-sm border rounded-lg outline-none focus:ring-2 focus:ring-brand resize-none"
                    ></textarea>
                  )}
                </div>
                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 pt-4 border-t">
                  <button type="button" onClick={closeModal} className="px-4 py-3 sm:py-2 text-gray-700 rounded-lg border sm:border-0">
                    Cancel
                  </button>
                  <button type="submit" className="px-4 py-3 sm:py-2 bg-brand text-white rounded-lg font-medium">
                    Save Expense
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-4 sm:p-6 space-y-4 overflow-y-auto">
                <div className="flex items-start gap-3 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                  <p>Please check the amount carefully. Are you sure you want to record this expense?</p>
                </div>

                <div className="text-center py-2">
                  <p className="text-xs text-gray-500 font-semibold uppercase">Expense Amount</p>
                  <p className="text-3xl sm:text-4xl font-bold text-red-600 mt-1 break-words">
                    {formatETB(parsedAmount)}
                  </p>
                </div>

                <div className="bg-gray-50 border rounded-lg p-3">
                  <p className="text-xs text-gray-500 font-semibold uppercase">Reason</p>
                  <p className="text-sm text-gray-900 mt-1 break-words whitespace-pre-wrap">{finalReason}</p>
                </div>

                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 pt-4 border-t">
                  <button
                    type="button"
                    onClick={() => setStep('form')}
                    disabled={isSubmitting}
                    className="px-4 py-3 sm:py-2 text-gray-700 rounded-lg border flex items-center justify-center"
                  >
                    <ArrowLeft className="w-4 h-4 mr-2" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmSave}
                    disabled={isSubmitting}
                    className="px-4 py-3 sm:py-2 bg-brand text-white rounded-lg font-medium flex items-center justify-center disabled:opacity-60"
                  >
                    <Check className="w-4 h-4 mr-2" />
                    {isSubmitting ? 'Saving...' : `Yes, Save ${formatETB(parsedAmount)}`}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}