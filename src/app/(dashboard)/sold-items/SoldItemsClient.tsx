// src/app/(dashboard)/sold-items/SoldItemsClient.tsx
'use client'

import { useState, useMemo, useEffect } from 'react'
import { formatETB, formatDate, formatNumber } from '@/utils/formatters'
import {
  Search, FileSpreadsheet, Receipt, User, Calendar,
  CreditCard, Banknote, X, Printer, ChevronRight, Package, Users, TrendingUp,
  Layers, Edit3, Trash2, Check, Wallet, HandCoins, PieChart, ArrowRightLeft, Eraser,
} from 'lucide-react'
import { deleteSaleAction, updateSaleAction } from './actions'
import ClearSalesModal from './ClearSalesModal'
import { amountsForMethod, getSaleBreakdown, summarizeSales } from './paymentUtils'
import ConfirmModal from '@/components/ConfirmModal'
import { useRouter } from 'next/navigation'

export interface SaleRecord {
  id: string
  total_amount: number
  payment_method: string
  payment_status: string
  created_at: string
  due_date?: string | null
  cash_amount?: number | null
  transfer_amount?: number | null
  credit_amount?: number | null
  customers?: { id: string; name: string; phone: string } | null
  sold_items: {
    id: string
    quantity: number
    price_at_time: number
    // Copy of the item's name/code saved when the sale was made. Used when the
    // item itself was deleted later (items is then null).
    item_name?: string | null
    item_code?: string | null
    items?: { id: string; name: string; code: string } | null
  }[]
}

interface CustomerGroup {
  id: string
  name: string
  phone: string
  total_amount: number
  total_paid: number
  total_credit: number
  total_transactions: number
  sales: SaleRecord[]
}

// Compact number formatting for KPI cards (independent of formatETB so "ETB" can be styled small)
const fmtMoney = (n: number) =>
  n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const fmtQty = (n: number) =>
  n.toLocaleString('en-US', { maximumFractionDigits: 3 })

function KpiCard({
  label, icon: Icon, accent, children, footer, onClick,
}: {
  label: string
  icon: React.ComponentType<{ className?: string }>
  accent: 'slate' | 'emerald' | 'red' | 'brand'
  children: React.ReactNode
  footer?: React.ReactNode
  onClick?: () => void
}) {
  const tone = {
    slate: { bar: 'bg-slate-400', icon: 'bg-slate-100 text-slate-600' },
    emerald: { bar: 'bg-emerald-500', icon: 'bg-emerald-50 text-emerald-600' },
    red: { bar: 'bg-red-500', icon: 'bg-red-50 text-red-600' },
    brand: { bar: 'bg-brand', icon: 'bg-brand/10 text-brand' },
  }[accent]

  const Comp: any = onClick ? 'button' : 'div'
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`group relative min-w-0 overflow-hidden rounded-xl border border-gray-200 bg-white p-3.5 text-left shadow-sm sm:p-4 ${
        onClick ? 'cursor-pointer transition-all hover:border-gray-300 hover:shadow-md active:scale-[0.99]' : ''
      }`}
    >
      <span className={`absolute inset-y-0 left-0 w-[3px] ${tone.bar}`} aria-hidden />
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-gray-500">{label}</p>
        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${tone.icon}`}>
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <div className="mt-2">{children}</div>
      {footer && <div className="mt-2 text-[11px] leading-tight text-gray-500">{footer}</div>}
    </Comp>
  )
}

export default function SoldItemsClient({
  initialData,
  isAdmin = false,
}: {
  initialData: any[]
  isAdmin?: boolean
}) {
  const router = useRouter()

  // Local copy so edits/deletes show instantly, then re-sync when the server sends fresh data
  const [sales, setSales] = useState<SaleRecord[]>(initialData as SaleRecord[])
  useEffect(() => { setSales(initialData as SaleRecord[]) }, [initialData])

  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null)
  const [isTodayItemsModalOpen, setIsTodayItemsModalOpen] = useState(false)

  // Edit / Delete State
  const [saleToEdit, setSaleToEdit] = useState<SaleRecord | null>(null)
  const [editMethod, setEditMethod] = useState('CASH')
  const [editStatus, setEditStatus] = useState('PAID')
  const [isUpdating, setIsUpdating] = useState(false)

  const [saleToDelete, setSaleToDelete] = useState<SaleRecord | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const [actionMessage, setActionMessage] = useState('')

  // Admin-only bulk clear
  const [isClearOpen, setIsClearOpen] = useState(false)

  // Group Sales by Customer (with paid / credit totals)
  const groupedCustomers = useMemo(() => {
    const groups = new Map<string, CustomerGroup>()

    sales.forEach(sale => {
      const custId = sale.customers?.id || 'WALK_IN'
      const custName = sale.customers?.name || 'Walk-in Customers'
      const custPhone = sale.customers?.phone || 'No Phone'

      if (!groups.has(custId)) {
        groups.set(custId, {
          id: custId, name: custName, phone: custPhone,
          total_amount: 0, total_paid: 0, total_credit: 0, total_transactions: 0, sales: [],
        })
      }

      const group = groups.get(custId)!
      const b = getSaleBreakdown(sale)
      group.total_amount += b.total
      group.total_paid += b.paid
      group.total_credit += b.owed
      group.total_transactions += 1
      group.sales.push(sale)
    })

    return Array.from(groups.values()).sort((a, b) => b.total_amount - a.total_amount)
  }, [sales])

  // Derived from id so it always reflects the latest data (and closes itself if its last sale is deleted)
  const selectedCustomerGroup = useMemo(
    () => groupedCustomers.find(g => g.id === selectedCustomerId) ?? null,
    [groupedCustomers, selectedCustomerId],
  )

  const filteredCustomers = useMemo(() => {
    const term = searchTerm.toLowerCase()
    return groupedCustomers.filter(group => group.name.toLowerCase().includes(term) || group.phone.toLowerCase().includes(term))
  }, [searchTerm, groupedCustomers])

  const ledgerTotals = useMemo(() => summarizeSales(sales), [sales])
  const unpaidReceipts = useMemo(() => sales.filter(s => getSaleBreakdown(s).owed > 0).length, [sales])
  const collectedPct = ledgerTotals.total > 0 ? Math.min(100, (ledgerTotals.paid / ledgerTotals.total) * 100) : 0

  const { totalItemsSoldToday, todayItemsList } = useMemo(() => {
    const todayStr = new Date().toDateString()
    const todaySales = sales.filter(s => new Date(s.created_at).toDateString() === todayStr)

    let totalQty = 0
    const itemsMap = new Map<string, { name: string, code: string, qty: number, revenue: number }>()

    todaySales.forEach(sale => {
      sale.sold_items.forEach(item => {
        const qty = Number(item.quantity) || 0
        totalQty += qty
        const itemName = item.items?.name || item.item_name || 'Unknown Item'
        const itemCode = item.items?.code || item.item_code || 'N/A'
        const itemId = item.items?.id || item.item_code || item.id
        const existing = itemsMap.get(itemId) || { name: itemName, code: itemCode, qty: 0, revenue: 0 }
        existing.qty += qty
        existing.revenue += (item.price_at_time * qty)
        itemsMap.set(itemId, existing)
      })
    })

    return { totalItemsSoldToday: totalQty, todayItemsList: Array.from(itemsMap.values()).sort((a, b) => b.qty - a.qty) }
  }, [sales])

  const handleEditClick = (sale: SaleRecord) => {
    setSaleToEdit(sale)
    setEditMethod(sale.payment_method || 'CASH')
    setEditStatus(sale.payment_status || 'PAID')
  }

  const handleSaveEdit = async () => {
    if (!saleToEdit) return
    setIsUpdating(true)
    const res = await updateSaleAction(saleToEdit.id, editMethod, editStatus)
    setIsUpdating(false)

    if (res.error) {
      alert(`Error updating: ${res.error}`)
    } else {
      const targetId = saleToEdit.id
      setSales(prev => prev.map(s => {
        if (s.id !== targetId) return s
        const amounts = amountsForMethod(editMethod, Number(s.total_amount) || 0)
        return { ...s, payment_method: editMethod, payment_status: editStatus, ...(amounts ?? {}) }
      }))
      setSaleToEdit(null)
      setActionMessage('Receipt updated successfully!')
      setTimeout(() => setActionMessage(''), 3000)
      router.refresh()
    }
  }

  const handleConfirmDelete = async () => {
    if (!saleToDelete) return
    const targetId = saleToDelete.id
    setIsDeleting(true)
    const res = await deleteSaleAction(targetId)
    setIsDeleting(false)
    setSaleToDelete(null)

    if (res.error) {
      alert(`Error deleting sale: ${res.error}`)
    } else {
      setSales(prev => prev.filter(s => s.id !== targetId))
      setActionMessage('Sale deleted & inventory stock restored!')
      setTimeout(() => setActionMessage(''), 3000)
      router.refresh()
    }
  }

  const handleCleared = (removedIds: string[] | null, deleted: number, restored: number) => {
    if (removedIds === null) {
      setSales([])
    } else {
      const removed = new Set(removedIds)
      setSales(prev => prev.filter(s => !removed.has(s.id)))
    }
    setSelectedCustomerId(null)
    setSaleToEdit(null)
    setIsClearOpen(false)
    setActionMessage(
      `${deleted} receipt${deleted === 1 ? '' : 's'} cleared${restored > 0 ? ` & stock restored for ${restored} item${restored === 1 ? '' : 's'}` : ''}.`
    )
    setTimeout(() => setActionMessage(''), 4000)
    router.refresh()
  }

  const getPaymentBadge = (method: string) => {
    const base = 'px-2 py-0.5 rounded text-[10px] font-bold flex items-center w-max border '
    switch (method?.toUpperCase()) {
      case 'CASH': return <span className={base + 'bg-emerald-100 text-emerald-800 border-emerald-200'}><Banknote className="w-3 h-3 mr-1"/> CASH</span>
      case 'TRANSFER': return <span className={base + 'bg-blue-100 text-blue-800 border-blue-200'}><CreditCard className="w-3 h-3 mr-1"/> TRANSFER</span>
      case 'CREDIT': return <span className={base + 'bg-red-100 text-red-800 border-red-200'}><User className="w-3 h-3 mr-1"/> CREDIT</span>
      case 'PARTIAL_CREDIT': return <span className={base + 'bg-orange-100 text-orange-800 border-orange-200'}><PieChart className="w-3 h-3 mr-1"/> PARTIAL CREDIT</span>
      case 'SPLIT_PAY': return <span className={base + 'bg-indigo-100 text-indigo-800 border-indigo-200'}><ArrowRightLeft className="w-3 h-3 mr-1"/> SPLIT</span>
      default: return <span className="bg-gray-100 text-gray-800 px-2 py-0.5 rounded text-[10px] font-bold w-max">{method}</span>
    }
  }

  // Edit dropdown: simple methods, plus the current method if it is PARTIAL_CREDIT / SPLIT_PAY
  const editMethodOptions = useMemo(() => {
    const opts = ['CASH', 'TRANSFER', 'CREDIT']
    const current = saleToEdit?.payment_method?.toUpperCase()
    if (current && !opts.includes(current)) opts.push(current)
    return opts
  }, [saleToEdit])

  return (
    <div className="space-y-4 sm:space-y-6 max-w-7xl mx-auto pb-12 relative">

      {/* Action Toast */}
      {actionMessage && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[160] max-w-[92vw] bg-emerald-600 text-white px-6 py-3 rounded-xl shadow-2xl font-bold text-sm animate-in fade-in flex items-center gap-2">
          <span>✓</span> {actionMessage}
        </div>
      )}

      {/* CONFIRMATION MODAL - High Z-Index to avoid being blocked by itemized modal */}
      <div className="relative z-[150]">
        <ConfirmModal
          isOpen={!!saleToDelete}
          title="Delete Sale & Restore Stock?"
          message="This action will permanently delete this transaction receipt and return the items back into your store inventory. Continue?"
          confirmText="Yes, Delete & Restore"
          cancelText="Cancel"
          type="danger"
          isLoading={isDeleting}
          onConfirm={handleConfirmDelete}
          onCancel={() => setSaleToDelete(null)}
        />
      </div>

      {/* ================= MODAL: CUSTOMER ITEMIZED BREAKDOWN ================= */}
      {selectedCustomerGroup && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[110] flex items-center justify-center p-0 sm:p-6 animate-in fade-in duration-200">
          <div className="bg-white sm:rounded-2xl shadow-2xl w-full max-w-3xl h-[100dvh] sm:h-auto sm:max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-3 overflow-hidden">
                <div className="bg-brand/10 p-2.5 rounded-xl text-brand shrink-0"><Receipt className="w-5 h-5 sm:w-6 sm:h-6" /></div>
                <div className="truncate">
                  <h3 className="font-black text-gray-900 text-base sm:text-lg truncate">Itemized Breakdown</h3>
                  <p className="text-xs text-gray-500 truncate">Customer: <span className="font-bold text-gray-800">{selectedCustomerGroup.name}</span> ({selectedCustomerGroup.phone})</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button onClick={() => window.print()} className="text-gray-500 hover:text-brand bg-white border border-gray-200 p-2 rounded-xl shadow-sm" title="Print Breakdown">
                  <Printer className="w-4 h-4" />
                </button>
                <button onClick={() => { setSelectedCustomerId(null); setSaleToEdit(null); }} className="text-gray-400 hover:text-gray-700 bg-white border border-gray-200 p-2 rounded-xl shadow-sm">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-3 sm:p-6 overflow-y-auto flex-1 space-y-5 bg-gray-50/50">
              {selectedCustomerGroup.sales.map((sale, sIdx) => {
                const b = getSaleBreakdown(sale)
                const isSettledCredit = b.credit > 0 && b.owed === 0
                return (
                  <div key={sale.id} className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">

                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
                      <div>
                        <span className="text-[11px] font-extrabold text-gray-400 uppercase tracking-wider block">Receipt #{sIdx + 1}</span>
                        <span className="font-bold text-gray-900 text-xs sm:text-sm flex items-center gap-1.5 mt-0.5">
                          <Calendar className="w-3.5 h-3.5 text-gray-400" /> {formatDate(sale.created_at)}
                        </span>
                      </div>

                      {saleToEdit?.id === sale.id ? (
                        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto bg-gray-50 p-2 rounded-xl border border-gray-200">
                          <select value={editMethod} onChange={e => setEditMethod(e.target.value)} className="p-1.5 bg-white border border-gray-300 rounded-lg text-xs font-bold outline-none">
                            {editMethodOptions.map(m => <option key={m} value={m}>{m.replace('_', ' ')}</option>)}
                          </select>
                          <select value={editStatus} onChange={e => setEditStatus(e.target.value)} className="p-1.5 bg-white border border-gray-300 rounded-lg text-xs font-bold outline-none">
                            <option value="PAID">PAID</option><option value="UNPAID">UNPAID</option>
                          </select>
                          <button onClick={handleSaveEdit} disabled={isUpdating} className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center">
                            <Check className="w-3.5 h-3.5 mr-1" /> {isUpdating ? 'Saving…' : 'Save'}
                          </button>
                          <button onClick={() => setSaleToEdit(null)} className="bg-gray-200 text-gray-700 px-3 py-1.5 rounded-lg text-xs font-bold">Cancel</button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between w-full sm:w-auto gap-4">
                          <div className="flex flex-wrap items-center gap-2">
                            {getPaymentBadge(sale.payment_method)}
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${sale.payment_status === 'PAID' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>{sale.payment_status}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button onClick={() => handleEditClick(sale)} className="p-1.5 text-gray-400 hover:text-brand bg-gray-50 rounded-lg" title="Edit Meta"><Edit3 className="w-4 h-4" /></button>
                            <button onClick={() => setSaleToDelete(sale)} className="p-1.5 text-gray-400 hover:text-red-500 bg-gray-50 rounded-lg" title="Delete Sale"><Trash2 className="w-4 h-4" /></button>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="border border-gray-100 rounded-xl overflow-x-auto bg-gray-50/50">
                      <table className="w-full text-left text-xs sm:text-sm whitespace-nowrap">
                        <thead className="border-b border-gray-100 text-gray-500 uppercase text-[10px]">
                          <tr>
                            <th className="px-3.5 py-2 font-bold">Item Name</th>
                            <th className="px-3.5 py-2 font-bold text-right">Qty</th>
                            <th className="px-3.5 py-2 font-bold text-right">Price</th>
                            <th className="px-3.5 py-2 font-bold text-right">Subtotal</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-white">
                          {sale.sold_items.map((item) => (
                            <tr key={item.id}>
                              <td className="px-3.5 py-2.5">
                                <p className="font-bold text-gray-900">{item.items?.name || item.item_name || 'Unknown'}</p>
                                <p className="text-[10px] text-gray-400 font-mono">{item.items?.code || item.item_code}</p>
                              </td>
                              <td className="px-3.5 py-2.5 text-right font-medium text-gray-600">{Number(item.quantity)}</td>
                              <td className="px-3.5 py-2.5 text-right text-gray-600">{formatETB(item.price_at_time)}</td>
                              <td className="px-3.5 py-2.5 text-right font-bold text-gray-900">{formatETB(item.price_at_time * Number(item.quantity))}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Payment breakdown: total / paid / credit owed */}
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        <div className="col-span-2 sm:col-span-1 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5">
                          <p className="text-[10px] font-extrabold uppercase tracking-wide text-gray-500">Receipt total</p>
                          <p className="text-sm sm:text-base font-semibold tabular-nums text-brand">{formatETB(b.total)}</p>
                        </div>

                        <div className="rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2.5">
                          <p className="text-[10px] font-extrabold uppercase tracking-wide text-emerald-700">Paid</p>
                          <p className="text-sm sm:text-base font-semibold tabular-nums text-emerald-800">{formatETB(b.paid)}</p>
                          {(b.cash > 0 || b.transfer > 0) && (
                            <p className="mt-0.5 text-[10px] font-semibold text-emerald-700/80">
                              {b.cash > 0 && <>Cash {formatETB(b.cash)}</>}
                              {b.cash > 0 && b.transfer > 0 && ' · '}
                              {b.transfer > 0 && <>Transfer {formatETB(b.transfer)}</>}
                            </p>
                          )}
                        </div>

                        <div className={`rounded-xl border px-3 py-2.5 ${b.owed > 0 ? 'border-red-200 bg-red-50' : 'border-gray-200 bg-gray-50'}`}>
                          <p className={`text-[10px] font-extrabold uppercase tracking-wide ${b.owed > 0 ? 'text-red-700' : 'text-gray-500'}`}>Credit owed</p>
                          <p className={`text-sm sm:text-base font-semibold tabular-nums ${b.owed > 0 ? 'text-red-700' : 'text-gray-400'}`}>{formatETB(b.owed)}</p>
                          {b.owed > 0 && sale.due_date && (
                            <p className="mt-0.5 text-[10px] font-semibold text-red-600">Due {formatDate(sale.due_date)}</p>
                          )}
                          {isSettledCredit && (
                            <p className="mt-0.5 text-[10px] font-semibold text-gray-500">Settled ({formatETB(b.credit)} was on credit)</p>
                          )}
                        </div>
                      </div>
                      <p className="text-gray-400 font-mono text-[11px]">ID: ...{sale.id.slice(-8)}</p>
                    </div>

                  </div>
                )
              })}
            </div>

            <div className="px-4 sm:px-6 py-3 sm:py-4 border-t border-gray-200 bg-white shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div className="grid grid-cols-3 gap-2 sm:gap-4">
                <div>
                  <p className="text-gray-500 font-bold uppercase text-[10px] sm:text-xs">Lifetime total</p>
                  <p className="text-sm sm:text-base font-semibold tabular-nums text-brand">{formatETB(selectedCustomerGroup.total_amount)}</p>
                </div>
                <div>
                  <p className="text-emerald-700 font-bold uppercase text-[10px] sm:text-xs">Total paid</p>
                  <p className="text-sm sm:text-base font-semibold tabular-nums text-emerald-700">{formatETB(selectedCustomerGroup.total_paid)}</p>
                </div>
                <div>
                  <p className="text-red-600 font-bold uppercase text-[10px] sm:text-xs">Credit owed</p>
                  <p className="text-sm sm:text-base font-semibold tabular-nums text-red-600">{formatETB(selectedCustomerGroup.total_credit)}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: TODAY'S ITEMS ================= */}
      {isTodayItemsModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[90] flex items-center justify-center p-3 sm:p-6 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-gray-100 bg-brand/5 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-3">
                <div className="bg-brand text-white p-2.5 rounded-xl shadow-sm"><TrendingUp className="w-5 h-5 sm:w-6 sm:h-6" /></div>
                <div>
                  <h3 className="font-black text-gray-900 text-base sm:text-lg">Items Sold Today</h3>
                  <p className="text-xs font-bold text-brand">{formatDate(new Date().toISOString()).split(',')[0]}</p>
                </div>
              </div>
              <button onClick={() => setIsTodayItemsModalOpen(false)} className="text-gray-400 hover:text-gray-900 bg-white border border-gray-200 p-2 rounded-xl shadow-sm"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-gray-50/50 space-y-3">
              {todayItemsList.length === 0 ? (
                <div className="text-center py-12 text-gray-500"><Package className="w-12 h-12 mx-auto text-gray-300 mb-3" /><p>No items sold today yet.</p></div>
              ) : (
                todayItemsList.map((item, idx) => (
                  <div key={idx} className="bg-white border border-gray-200 p-3.5 sm:p-4 rounded-xl shadow-sm flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5 overflow-hidden">
                      <div className="bg-gray-100 text-gray-600 font-black text-sm w-9 h-9 rounded-xl flex items-center justify-center shrink-0">#{idx + 1}</div>
                      <div className="truncate"><p className="font-bold text-gray-900 text-xs sm:text-sm truncate">{item.name}</p><p className="text-[11px] text-gray-400 font-mono truncate">{item.code}</p></div>
                    </div>
                    <div className="text-right shrink-0"><p className="text-xs sm:text-sm font-black text-brand bg-brand/10 px-2.5 py-1 rounded-lg inline-block">{formatNumber(item.qty)} Sold</p><p className="text-[11px] font-bold text-gray-500 mt-1">{formatETB(item.revenue)}</p></div>
                  </div>
                ))
              )}
            </div>
            <div className="px-4 sm:px-6 py-4 border-t border-gray-200 bg-white flex justify-between items-center shrink-0">
              <span className="text-gray-500 font-bold uppercase text-xs">Total Quantity Today</span>
              <span className="text-xl sm:text-2xl font-black text-gray-900">{formatNumber(totalItemsSoldToday)}</span>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: CLEAR SALES (ADMIN ONLY) ================= */}
      {isAdmin && isClearOpen && (
        <ClearSalesModal
          sales={sales}
          onClose={() => setIsClearOpen(false)}
          onCleared={handleCleared}
        />
      )}

      {/* ================= MAIN LEDGER VIEW ================= */}
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 bg-white p-3.5 sm:p-4 rounded-2xl border border-gray-200 shadow-sm">
        <div className="relative flex-1 max-w-lg">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-gray-400" />
          <input
            type="text" placeholder="Search Customer by name or phone..."
            value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 sm:pl-11 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-brand/30 focus:border-brand outline-none text-base sm:text-sm transition-all shadow-sm"
          />
        </div>
        <div className="flex items-stretch gap-2 shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setIsClearOpen(true)}
              disabled={sales.length === 0}
              className="flex-1 sm:flex-none bg-white border border-red-200 hover:bg-red-50 hover:border-red-300 text-red-600 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all shadow-sm flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Eraser className="h-4 w-4 mr-2" /> Clear Sales
            </button>
          )}
          <button className="flex-1 sm:flex-none bg-white border border-gray-300 hover:border-brand text-gray-700 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all shadow-sm flex items-center justify-center">
            <FileSpreadsheet className="h-4 w-4 mr-2" /> Export Ledgers
          </button>
        </div>
      </div>

      {/* Summary KPI cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <KpiCard
          label="Total Revenue"
          icon={Users}
          accent="slate"
          footer={<>{sales.length} receipt{sales.length === 1 ? '' : 's'} · {groupedCustomers.length} customer{groupedCustomers.length === 1 ? '' : 's'}</>}
        >
          <p className="truncate text-lg font-semibold leading-none tracking-tight text-gray-900 tabular-nums sm:text-xl">
            <span className="mr-1 text-[11px] font-medium text-gray-400">ETB</span>{fmtMoney(ledgerTotals.total)}
          </p>
        </KpiCard>

        <KpiCard
          label="Total Paid"
          icon={Wallet}
          accent="emerald"
          footer={
            <div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-gray-100">
                <div className="h-full rounded-full bg-emerald-500" style={{ width: `${collectedPct}%` }} />
              </div>
              <p className="mt-1.5">{collectedPct.toFixed(1)}% collected</p>
            </div>
          }
        >
          <p className="truncate text-lg font-semibold leading-none tracking-tight text-emerald-700 tabular-nums sm:text-xl">
            <span className="mr-1 text-[11px] font-medium text-emerald-600/60">ETB</span>{fmtMoney(ledgerTotals.paid)}
          </p>
        </KpiCard>

        <KpiCard
          label="Credit Owed"
          icon={HandCoins}
          accent="red"
          footer={unpaidReceipts > 0 ? <>{unpaidReceipts} unpaid receipt{unpaidReceipts === 1 ? '' : 's'}</> : <>No outstanding credit</>}
        >
          <p className={`truncate text-lg font-semibold leading-none tracking-tight tabular-nums sm:text-xl ${ledgerTotals.owed > 0 ? 'text-red-600' : 'text-gray-400'}`}>
            <span className={`mr-1 text-[11px] font-medium ${ledgerTotals.owed > 0 ? 'text-red-400' : 'text-gray-300'}`}>ETB</span>{fmtMoney(ledgerTotals.owed)}
          </p>
        </KpiCard>

        <KpiCard
          label="Items Sold Today"
          icon={Package}
          accent="brand"
          onClick={() => setIsTodayItemsModalOpen(true)}
          footer={
            <span className="flex items-center justify-between gap-1">
              <span>{todayItemsList.length} product{todayItemsList.length === 1 ? '' : 's'} · view details</span>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-gray-400 transition-transform group-hover:translate-x-0.5" />
            </span>
          }
        >
          <p className="truncate text-lg font-semibold leading-none tracking-tight text-gray-900 tabular-nums sm:text-xl">
            {fmtQty(totalItemsSoldToday)}
            <span className="ml-1.5 text-[11px] font-medium text-gray-400">units</span>
          </p>
        </KpiCard>
      </div>

      {/* Customers Desktop Table */}
      <div className="hidden md:block bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <table className="w-full text-left text-sm text-gray-600">
          <thead className="bg-gray-50 text-gray-900 border-b border-gray-200">
            <tr>
              <th className="px-5 py-4 font-bold uppercase text-xs text-gray-500">Customer Name</th>
              <th className="px-5 py-4 font-bold uppercase text-xs text-gray-500">Phone</th>
              <th className="px-5 py-4 font-bold uppercase text-xs text-gray-500 text-center">Orders</th>
              <th className="px-5 py-4 font-bold uppercase text-xs text-gray-500 text-right">Total</th>
              <th className="px-5 py-4 font-bold uppercase text-xs text-emerald-600 text-right">Paid</th>
              <th className="px-5 py-4 font-bold uppercase text-xs text-red-500 text-right">Credit Owed</th>
              <th className="px-5 py-4 font-bold uppercase text-xs text-gray-500 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filteredCustomers.length === 0 ? (
              <tr><td colSpan={7} className="px-6 py-12 text-center text-gray-500">No customers found.</td></tr>
            ) : (
              filteredCustomers.map((group) => (
                <tr key={group.id} className="hover:bg-brand/5 transition-colors group">
                  <td onClick={() => setSelectedCustomerId(group.id)} className="px-5 py-4 font-bold text-gray-900 cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <div className="bg-brand/10 p-2 rounded-xl text-brand shrink-0"><User className="w-4 h-4"/></div>
                      <span className="truncate">{group.name}</span>
                    </div>
                  </td>
                  <td onClick={() => setSelectedCustomerId(group.id)} className="px-5 py-4 font-mono text-gray-500 cursor-pointer">{group.phone}</td>
                  <td onClick={() => setSelectedCustomerId(group.id)} className="px-5 py-4 text-center font-bold text-gray-900 bg-gray-50/30 cursor-pointer">{group.total_transactions}</td>
                  <td onClick={() => setSelectedCustomerId(group.id)} className="px-5 py-4 text-right font-black text-gray-900 cursor-pointer">{formatETB(group.total_amount)}</td>
                  <td onClick={() => setSelectedCustomerId(group.id)} className="px-5 py-4 text-right font-black text-emerald-700 cursor-pointer">{formatETB(group.total_paid)}</td>
                  <td onClick={() => setSelectedCustomerId(group.id)} className={`px-5 py-4 text-right font-black cursor-pointer ${group.total_credit > 0 ? 'text-red-600' : 'text-gray-300'}`}>{formatETB(group.total_credit)}</td>
                  <td className="px-5 py-4">
                    <div className="flex items-center justify-end gap-2">
                      <button onClick={() => setSelectedCustomerId(group.id)} className="text-brand inline-flex items-center font-bold text-xs bg-brand/10 hover:bg-brand hover:text-white px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap">
                        <Layers className="w-3.5 h-3.5 mr-1" /> Breakdown
                      </button>
                      {group.sales.length === 1 && (
                        <button
                          onClick={(e) => { e.stopPropagation(); setSaleToDelete(group.sales[0]); }}
                          className="text-red-400 hover:text-red-600 bg-red-50 hover:bg-red-100 p-2 rounded-lg transition-colors"
                          title="Delete Sale & Restore Stock"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Customers Mobile List */}
      <div className="md:hidden space-y-3">
        {filteredCustomers.length === 0 ? (
          <div className="bg-white p-8 rounded-2xl text-center text-gray-500 border border-gray-200 text-sm">No customers found.</div>
        ) : (
          filteredCustomers.map((group) => (
            <div key={group.id} className="bg-white border border-gray-200 p-4 rounded-2xl shadow-sm hover:border-brand transition-all">
              <div onClick={() => setSelectedCustomerId(group.id)} className="flex justify-between items-start gap-3 mb-3 cursor-pointer">
                <div className="min-w-0">
                  <h4 className="font-bold text-gray-900 text-sm sm:text-base flex items-center gap-2 truncate">
                    <User className="w-4 h-4 text-brand shrink-0" /> <span className="truncate">{group.name}</span>
                  </h4>
                  <p className="text-xs text-gray-400 mt-1 font-mono">{group.phone}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-black text-gray-900 text-sm sm:text-base">{formatETB(group.total_amount)}</p>
                  <span className="text-[10px] font-bold text-brand bg-brand/10 px-2 py-0.5 rounded-full mt-1 inline-block">
                    {group.total_transactions} orders
                  </span>
                </div>
              </div>

              <div onClick={() => setSelectedCustomerId(group.id)} className="grid grid-cols-2 gap-2 mb-3 cursor-pointer">
                <div className="rounded-xl bg-emerald-50 border border-emerald-100 px-3 py-2">
                  <p className="text-[10px] font-extrabold uppercase text-emerald-700">Paid</p>
                  <p className="text-sm font-black text-emerald-800">{formatETB(group.total_paid)}</p>
                </div>
                <div className={`rounded-xl border px-3 py-2 ${group.total_credit > 0 ? 'bg-red-50 border-red-100' : 'bg-gray-50 border-gray-100'}`}>
                  <p className={`text-[10px] font-extrabold uppercase ${group.total_credit > 0 ? 'text-red-700' : 'text-gray-400'}`}>Credit owed</p>
                  <p className={`text-sm font-black ${group.total_credit > 0 ? 'text-red-700' : 'text-gray-400'}`}>{formatETB(group.total_credit)}</p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                {group.sales.length === 1 ? (
                  <button
                    onClick={() => setSaleToDelete(group.sales[0])}
                    className="text-red-500 bg-red-50 hover:bg-red-100 px-3 py-2 rounded-xl font-bold text-xs flex items-center gap-1 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                ) : <span className="text-xs text-gray-400">{group.sales.length} receipts</span>}
                <button
                  onClick={() => setSelectedCustomerId(group.id)}
                  className="ml-auto text-brand bg-brand/10 hover:bg-brand hover:text-white px-3.5 py-2 rounded-xl font-bold text-xs flex items-center gap-1 transition-colors"
                >
                  <Layers className="w-3.5 h-3.5" /> Breakdown
                </button>
              </div>
            </div>
          ))
        )}
      </div>

    </div>
  )
}