// src/app/(dashboard)/credit-sales/CreditSalesClient.tsx
'use client'
import { useMemo, useState } from 'react'
import { formatETB, formatDate } from '@/utils/formatters'
import { CheckCircle, AlertCircle, Calendar, Search, X } from 'lucide-react'
import ReceivePaymentModal from "./ReceivePaymentModal"
import {
  type BankOption,
  type CreditPaymentResult,
  type CreditSale,
  creditPortion,
  owedAmount,
  paidUpfront,
} from './creditHelpers'

type Filter = 'all' | 'unpaid' | 'settled'

const isUnpaid = (s: CreditSale) => (s.payment_status ?? '').toUpperCase() === 'UNPAID'

// What to show in the "Payment" column. A sale paid with cash AND/OR transfer
// AND a credit part (any "mixed" sale) is labelled MIXED CREDIT, whatever method
// name the shop saved it under.
function paymentLabel(sale: CreditSale) {
  const method = (sale.payment_method ?? '').toUpperCase()
  const unpaid = isUnpaid(sale)
  if (method === 'CREDIT') {
    // A credit sale that already received a payment is no longer "full" credit.
    return unpaid && paidUpfront(sale) > 0
      ? { text: 'PARTIAL CREDIT', cls: 'bg-orange-100 text-orange-800 border-orange-200' }
      : { text: 'FULL CREDIT', cls: 'bg-red-100 text-red-800 border-red-200' }
  }
  if (unpaid && method !== 'PARTIAL_CREDIT' && paidUpfront(sale) > 0 && creditPortion(sale) > 0) {
    return { text: 'MIXED CREDIT', cls: 'bg-purple-100 text-purple-800 border-purple-200' }
  }
  switch (method) {
    case 'PARTIAL_CREDIT': return { text: 'PARTIAL CREDIT', cls: 'bg-orange-100 text-orange-800 border-orange-200' }
    case 'SPLIT_PAY': return { text: 'SPLIT', cls: 'bg-indigo-100 text-indigo-800 border-indigo-200' }
    case 'CASH': return { text: 'CASH', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' }
    case 'TRANSFER': return { text: 'TRANSFER', cls: 'bg-blue-100 text-blue-800 border-blue-200' }
    default: return { text: sale.payment_method || '—', cls: 'bg-gray-100 text-gray-800 border-gray-200' }
  }
}

export default function CreditSalesClient({
  initialSales,
  bankAccounts,
}: {
  initialSales: CreditSale[]
  bankAccounts: BankOption[]
}) {
  // Unpaid first (newest first inside each group). Settled rows stay where they
  // are until the page is reloaded, so nothing jumps around while you work.
  const [sales, setSales] = useState<CreditSale[]>(() =>
    [...initialSales].sort((a, b) => Number(isUnpaid(b)) - Number(isUnpaid(a)))
  )
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [saleToPay, setSaleToPay] = useState<CreditSale | null>(null)
  const [notice, setNotice] = useState('')

  const today = new Date().toLocaleDateString('en-CA') // YYYY-MM-DD in the user's own time zone
  const isOverdue = (s: CreditSale) => isUnpaid(s) && !!s.due_date && s.due_date < today

  const stats = useMemo(() => {
    const unpaid = sales.filter(isUnpaid)
    return {
      total: sales.length,
      unpaid: unpaid.length,
      settled: sales.length - unpaid.length,
      overdue: unpaid.filter(isOverdue).length,
      debt: unpaid.reduce((sum, s) => sum + owedAmount(s), 0),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sales, today])

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return sales.filter((s) => {
      if (filter === 'unpaid' && !isUnpaid(s)) return false
      if (filter === 'settled' && isUnpaid(s)) return false
      if (!q) return true
      return (s.customers?.name ?? 'unknown').toLowerCase().includes(q) || s.id.toLowerCase().endsWith(q)
    })
  }, [sales, filter, search])

  // The database already did the work and returned the sale's new numbers:
  // just show them (no second copy of the money rules in the browser).
  const handlePaid = (saleId: string, r: CreditPaymentResult) => {
    const sale = sales.find((s) => s.id === saleId)
    setSales((prev) =>
      prev.map((s) =>
        s.id === saleId
          ? {
              ...s,
              payment_status: r.payment_status,
              payment_method: r.payment_method,
              cash_amount: r.cash_amount,
              transfer_amount: r.transfer_amount,
              credit_amount: r.credit_amount,
            }
          : s,
      ),
    )
    const who = sale?.customers?.name || 'the customer'
    setNotice(
      r.settled
        ? `Received ${formatETB(r.paid)} from ${who}. The sale is fully paid.`
        : `Received ${formatETB(r.paid)} from ${who}. ${formatETB(r.remaining)} is still owed.`,
    )
    setSaleToPay(null)
  }

  const chips: { key: Filter; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: stats.total },
    { key: 'unpaid', label: 'Unpaid', count: stats.unpaid },
    { key: 'settled', label: 'Settled', count: stats.settled },
  ]

  return (
    <div className="space-y-6">
      {saleToPay && (
        <ReceivePaymentModal
          key={saleToPay.id}
          sale={saleToPay}
          banks={bankAccounts}
          onClose={() => setSaleToPay(null)}
          onPaid={handlePaid}
        />
      )}

      <div className="bg-red-50 border border-red-100 p-6 rounded-xl flex justify-between items-center gap-4">
        <div>
          <p className="text-sm font-bold text-red-800 uppercase tracking-wider">Total Unpaid Customer Debt</p>
          <p className="text-3xl font-extrabold text-red-600 mt-1">{formatETB(stats.debt)}</p>
          <p className="text-xs text-red-700/80 mt-1">
            {stats.unpaid} unpaid sale{stats.unpaid === 1 ? '' : 's'}
            {stats.overdue > 0 && <> · <span className="font-bold">{stats.overdue} overdue</span></>}
          </p>
        </div>
        <AlertCircle className="w-10 h-10 text-red-300 shrink-0" />
      </div>

      {notice && (
        <div role="status" className="flex items-start justify-between gap-3 bg-emerald-50 border border-emerald-100 text-emerald-800 text-sm rounded-lg p-3">
          <span>{notice}</span>
          <button onClick={() => setNotice('')} aria-label="Dismiss" className="shrink-0 text-emerald-500 hover:text-emerald-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[12rem] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer or receipt..."
            className="w-full pl-9 pr-3 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
          />
        </div>
        <div className="flex gap-2">
          {chips.map((c) => (
            <button
              key={c.key}
              onClick={() => setFilter(c.key)}
              aria-pressed={filter === c.key}
              className={`px-3 py-2 rounded-full text-xs font-bold border transition-colors ${
                filter === c.key
                  ? 'bg-brand text-white border-brand'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-brand hover:text-brand'
              }`}
            >
              {c.label} <span className="opacity-70">{c.count}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto shadow-sm">
        <table className="w-full text-left text-sm text-gray-600 whitespace-nowrap">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="px-6 py-4 font-semibold">Customer Details</th>
              <th className="px-6 py-4 font-semibold">Sale Date</th>
              <th className="px-6 py-4 font-semibold">Due Date</th>
              <th className="px-6 py-4 font-semibold">Payment</th>
              <th className="px-6 py-4 font-semibold text-right">Sale Total</th>
              <th className="px-6 py-4 font-semibold text-right">Amount Owed</th>
              <th className="px-6 py-4 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {visible.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center text-gray-500">
                  {sales.length === 0 ? 'No credit sales found.' : 'No credit sales match this filter.'}
                </td>
              </tr>
            ) : (
              visible.map((sale) => {
                const unpaid = isUnpaid(sale)
                const method = paymentLabel(sale)
                const upfront = paidUpfront(sale)
                return (
                  <tr key={sale.id} className={`hover:bg-gray-50 ${unpaid ? '' : 'opacity-50 bg-gray-50'}`}>
                    <td className="px-6 py-4">
                      <p className="font-bold text-gray-900">{sale.customers?.name || 'Unknown'}</p>
                      <p className="text-xs text-gray-500 font-mono">Receipt: ...{sale.id.slice(-6)}</p>
                    </td>
                    <td className="px-6 py-4">{formatDate(sale.created_at)}</td>
                    <td className="px-6 py-4">
                      {sale.due_date ? (
                        <span
                          className={`flex items-center font-medium px-2 py-1 rounded w-max text-xs ${
                            isOverdue(sale) ? 'text-red-700 bg-red-100' : 'text-red-600 bg-red-50'
                          }`}
                        >
                          <Calendar className="w-3.5 h-3.5 mr-1" /> {sale.due_date}
                          {isOverdue(sale) && <span className="ml-1.5 font-bold">OVERDUE</span>}
                        </span>
                      ) : (
                        <span className="text-gray-400 italic text-xs">No Due Date</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${method.cls}`}>{method.text}</span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <p className="font-semibold text-gray-900">{formatETB(Number(sale.total_amount))}</p>
                      {unpaid && upfront > 0 && (
                        <p className="text-xs text-emerald-600">
                          Paid so far {formatETB(upfront)}
                          {Number(sale.cash_amount) > 0 && Number(sale.transfer_amount) > 0 && (
                            <> (cash {formatETB(Number(sale.cash_amount ?? 0))} + transfer {formatETB(Number(sale.transfer_amount ?? 0))})</>
                          )}
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right font-extrabold text-gray-900">
                      {unpaid ? formatETB(owedAmount(sale)) : <span className="text-gray-400">—</span>}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {unpaid ? (
                        <button
                          onClick={() => setSaleToPay(sale)}
                          className="bg-emerald-100 text-emerald-700 hover:bg-emerald-600 hover:text-white px-3 py-1.5 rounded-lg font-bold text-xs transition-colors flex items-center ml-auto"
                        >
                          <CheckCircle className="w-4 h-4 mr-1" /> Mark Paid
                        </button>
                      ) : (
                        <span className="text-emerald-600 font-bold text-xs flex items-center justify-end">
                          <CheckCircle className="w-4 h-4 mr-1" /> SETTLED
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}