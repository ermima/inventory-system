// src/app/(dashboard)/credit-sales/ReceivePaymentModal.tsx
'use client'
import { useEffect, useState } from 'react'
import { X, Loader2, Banknote, CreditCard, ArrowRightLeft, Building2 } from 'lucide-react'
import { formatETB } from '@/utils/formatters'
import { recordCreditPayment } from './actions'
import {
  type BankOption,
  type CreditPaymentResult,
  type CreditSale,
  type PayMethod,
  type PayMode,
  checkPayment,
  owedAmount,
  paidUpfront,
} from './creditHelpers'

const inputCls =
  'h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-base text-gray-900 outline-none placeholder:text-gray-400 focus:border-brand focus:ring-2 focus:ring-brand/20'

const choiceCls = (active: boolean) =>
  `flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-bold transition-colors sm:text-sm ${
    active
      ? 'border-brand bg-brand text-white shadow-sm'
      : 'border-gray-200 bg-gray-50 text-gray-600 hover:border-brand'
  }`

export default function ReceivePaymentModal({
  sale,
  banks,
  onClose,
  onPaid,
}: {
  sale: CreditSale
  banks: BankOption[]
  onClose: () => void
  onPaid: (saleId: string, result: CreditPaymentResult) => void
}) {
  const owed = owedAmount(sale)

  const [mode, setMode] = useState<PayMode>('full')
  const [partAmount, setPartAmount] = useState('')
  const [method, setMethod] = useState<PayMethod>('CASH')
  const [cashPart, setCashPart] = useState('')
  const [bankId, setBankId] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const check = checkPayment(owed, { mode, partAmount, method, cashPart, bankId })

  // Lock page scroll behind the dialog; Escape closes it (unless a payment is being saved).
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !submitting) onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [submitting, onClose])

  const submit = async () => {
    if (submitting || !check.ok) return // the guard also stops a double click
    setSubmitting(true)
    setError('')
    const res = await recordCreditPayment({
      saleId: sale.id,
      expectedOwed: owed,
      cashAmount: check.cash,
      transferAmount: check.transfer,
      bankAccountId: check.transfer > 0 ? bankId : null,
    })
    if (res.error || !res.result) {
      setError(res.error ?? 'Something went wrong. Please try again.')
      setSubmitting(false)
      return
    }
    onPaid(sale.id, res.result)
  }

  const needsBank = method !== 'CASH'

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !submitting) onClose() }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="receive-payment-title"
        className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-w-md sm:rounded-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-5 py-4">
          <div className="min-w-0">
            <h3 id="receive-payment-title" className="text-base font-bold text-gray-900">Receive payment</h3>
            <p className="truncate text-xs text-gray-500">
              {sale.customers?.name || 'Unknown customer'} · Receipt ...{sale.id.slice(-6)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close"
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-40"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto px-5 py-4">
          {/* Where the sale stands */}
          <div className="grid grid-cols-3 gap-2 rounded-xl border border-gray-200 bg-gray-50 p-3 text-center">
            <div>
              <p className="text-[10px] font-bold uppercase text-gray-500">Sale total</p>
              <p className="text-sm font-black text-gray-900">{formatETB(Number(sale.total_amount))}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-gray-500">Paid so far</p>
              <p className="text-sm font-black text-emerald-600">{formatETB(paidUpfront(sale))}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-gray-500">Still owed</p>
              <p className="text-sm font-black text-red-600">{formatETB(owed)}</p>
            </div>
          </div>

          {/* 1. How much */}
          <section>
            <p className="mb-2 text-xs font-bold text-gray-700">1. How much is the customer paying now?</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setMode('full')} aria-pressed={mode === 'full'} className={choiceCls(mode === 'full')}>
                Pay in full
              </button>
              <button type="button" onClick={() => setMode('part')} aria-pressed={mode === 'part'} className={choiceCls(mode === 'part')}>
                Pay part
              </button>
            </div>
            {mode === 'full' ? (
              <p className="mt-2 text-sm font-semibold text-gray-800">The customer pays {formatETB(owed)}.</p>
            ) : (
              <div className="mt-2">
                <label className="mb-1 block text-[10px] font-black uppercase text-gray-500" htmlFor="pay-part">
                  Amount paid now (ETB)
                </label>
                <input
                  id="pay-part"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  placeholder="ETB"
                  autoFocus
                  value={partAmount}
                  onChange={(e) => setPartAmount(e.target.value)}
                  className={inputCls}
                />
              </div>
            )}
          </section>

          {/* 2. How */}
          <section>
            <p className="mb-2 text-xs font-bold text-gray-700">2. How is it paid?</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setMethod('CASH')} aria-pressed={method === 'CASH'} className={choiceCls(method === 'CASH')}>
                <Banknote className="h-4 w-4 shrink-0" /> Cash
              </button>
              <button type="button" onClick={() => setMethod('TRANSFER')} aria-pressed={method === 'TRANSFER'} className={choiceCls(method === 'TRANSFER')}>
                <CreditCard className="h-4 w-4 shrink-0" /> Transfer
              </button>
              <button type="button" onClick={() => setMethod('BOTH')} aria-pressed={method === 'BOTH'} className={choiceCls(method === 'BOTH')}>
                <ArrowRightLeft className="h-4 w-4 shrink-0" /> Both
              </button>
            </div>

            {method === 'BOTH' && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[10px] font-black uppercase text-gray-500" htmlFor="pay-cash-part">
                    Cash part (ETB)
                  </label>
                  <input
                    id="pay-cash-part"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    placeholder="ETB"
                    value={cashPart}
                    onChange={(e) => setCashPart(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <p className="mb-1 text-[10px] font-black uppercase text-gray-500">Transfer part</p>
                  <div className="flex h-11 items-center rounded-lg border border-gray-200 bg-gray-50 px-3 text-base font-black text-gray-800">
                    {check.ok ? formatETB(check.transfer) : '—'}
                  </div>
                </div>
              </div>
            )}

            {needsBank && (
              <div className="relative mt-2">
                <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <select
                  aria-label="Bank account that received the transfer"
                  value={bankId}
                  onChange={(e) => setBankId(e.target.value)}
                  className={`${inputCls} appearance-none pl-9 font-semibold`}
                >
                  <option value="">Bank that received the transfer…</option>
                  {banks.map((b) => (
                    <option key={b.id} value={b.id}>{b.bank_name}</option>
                  ))}
                </select>
              </div>
            )}
          </section>

          {/* Result preview */}
          <div
            className={`rounded-xl border px-3 py-2.5 text-sm ${
              check.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-gray-200 bg-gray-50 text-gray-500'
            }`}
            aria-live="polite"
          >
            {check.ok ? (
              check.remaining === 0 ? (
                <>
                  Receiving <b>{formatETB(check.amount)}</b> settles this sale. It will be marked <b>PAID</b>.
                </>
              ) : (
                <>
                  Receiving <b>{formatETB(check.amount)}</b>. <b>{formatETB(check.remaining)}</b> will still be owed.
                </>
              )
            ) : (
              check.message
            )}
            {check.ok && (
              <p className="mt-1 text-xs text-emerald-800/80">
                Cash {formatETB(check.cash)} · Transfer {formatETB(check.transfer)}
              </p>
            )}
          </div>

          {error && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-2 border-t border-gray-100 bg-gray-50 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="h-11 flex-1 rounded-xl border border-gray-300 bg-white text-sm font-bold text-gray-700 hover:bg-gray-100 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={submitting || !check.ok}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-brand text-sm font-bold text-white hover:bg-brand-hover disabled:bg-gray-200 disabled:text-gray-400"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {check.ok ? `Receive ${formatETB(check.amount)}` : 'Receive payment'}
          </button>
        </div>
      </div>
    </div>
  )
}