// src/app/(dashboard)/sold-items/SoldItemsClient.tsx
'use client'

import { useState, useMemo } from 'react'
import { formatETB, formatDate, formatNumber } from '@/utils/formatters'
import { 
  Search, FileSpreadsheet, Receipt, User, Calendar, 
  CreditCard, Banknote, X, Printer, ChevronRight, Package, Users, TrendingUp, Layers, Edit3, Trash2, Check
} from 'lucide-react'
import { deleteSaleAction, updateSaleAction } from './actions'
import ConfirmModal from '@/components/ConfirmModal'
import { useRouter } from 'next/navigation'

interface SaleRecord {
  id: string
  total_amount: number
  payment_method: string
  payment_status: string
  created_at: string
  customers?: { id: string; name: string; phone: string } | null
  sold_items: {
    id: string
    quantity: number
    price_at_time: number
    items?: { id: string; name: string; code: string } | null
  }[]
}

interface CustomerGroup {
  id: string
  name: string
  phone: string
  total_amount: number
  total_transactions: number
  sales: SaleRecord[]
}

export default function SoldItemsClient({ initialData }: { initialData: any[] }) {
  const router = useRouter()
  const sales = initialData as SaleRecord[]
  
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCustomerGroup, setSelectedCustomerGroup] = useState<CustomerGroup | null>(null)
  const [isTodayItemsModalOpen, setIsTodayItemsModalOpen] = useState(false)

  // Edit / Delete State
  const [saleToEdit, setSaleToEdit] = useState<SaleRecord | null>(null)
  const [editMethod, setEditMethod] = useState('CASH')
  const [editStatus, setEditStatus] = useState('PAID')
  const [isUpdating, setIsUpdating] = useState(false)
  
  const [saleToDelete, setSaleToDelete] = useState<SaleRecord | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  
  const [actionMessage, setActionMessage] = useState('')

  // Group Sales by Customer
  const groupedCustomers = useMemo(() => {
    const groups = new Map<string, CustomerGroup>()

    sales.forEach(sale => {
      const custId = sale.customers?.id || 'WALK_IN'
      const custName = sale.customers?.name || 'Walk-in Customers'
      const custPhone = sale.customers?.phone || 'No Phone'

      if (!groups.has(custId)) {
        groups.set(custId, { id: custId, name: custName, phone: custPhone, total_amount: 0, total_transactions: 0, sales: [] })
      }

      const group = groups.get(custId)!
      group.total_amount += Number(sale.total_amount)
      group.total_transactions += 1
      group.sales.push(sale)
    })

    return Array.from(groups.values()).sort((a, b) => b.total_amount - a.total_amount)
  }, [sales])

  const filteredCustomers = useMemo(() => {
    const term = searchTerm.toLowerCase()
    return groupedCustomers.filter(group => group.name.toLowerCase().includes(term) || group.phone.toLowerCase().includes(term))
  }, [searchTerm, groupedCustomers])

  const { totalItemsSoldToday, todayItemsList } = useMemo(() => {
    const todayStr = new Date().toDateString()
    const todaySales = sales.filter(s => new Date(s.created_at).toDateString() === todayStr)
    
    let totalQty = 0
    const itemsMap = new Map<string, { name: string, code: string, qty: number, revenue: number }>()

    todaySales.forEach(sale => {
      sale.sold_items.forEach(item => {
        const qty = Number(item.quantity) || 0
        totalQty += qty
        const itemId = item.items?.id || item.id
        const existing = itemsMap.get(itemId) || { name: item.items?.name || 'Unknown Item', code: item.items?.code || 'N/A', qty: 0, revenue: 0 }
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
      if (selectedCustomerGroup) {
        const updatedSales = selectedCustomerGroup.sales.map(s => 
          s.id === saleToEdit.id ? { ...s, payment_method: editMethod, payment_status: editStatus } : s
        )
        setSelectedCustomerGroup({ ...selectedCustomerGroup, sales: updatedSales })
      }
      setSaleToEdit(null)
      setActionMessage('Receipt updated successfully!')
      setTimeout(() => setActionMessage(''), 3000)
      router.refresh()
    }
  }

  const handleConfirmDelete = async () => {
    if (!saleToDelete) return
    setIsDeleting(true)
    const res = await deleteSaleAction(saleToDelete.id)
    setIsDeleting(false)
    setSaleToDelete(null)

    if (res.error) {
      alert(`Error deleting sale: ${res.error}`)
    } else {
      if (selectedCustomerGroup) {
        const filteredSales = selectedCustomerGroup.sales.filter(s => s.id !== saleToDelete.id)
        if (filteredSales.length === 0) {
          setSelectedCustomerGroup(null)
        } else {
          const newTotal = filteredSales.reduce((sum, s) => sum + Number(s.total_amount), 0)
          setSelectedCustomerGroup({
            ...selectedCustomerGroup,
            sales: filteredSales,
            total_amount: newTotal,
            total_transactions: filteredSales.length
          })
        }
      }
      setActionMessage('Sale deleted & inventory stock restored!')
      setTimeout(() => setActionMessage(''), 3000)
      router.refresh()
    }
  }

  const getPaymentBadge = (method: string) => {
    switch (method?.toUpperCase()) {
      case 'CASH': return <span className="bg-emerald-100 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded text-[10px] font-bold flex items-center w-max"><Banknote className="w-3 h-3 mr-1"/> CASH</span>
      case 'TRANSFER': return <span className="bg-blue-100 text-blue-800 border border-blue-200 px-2 py-0.5 rounded text-[10px] font-bold flex items-center w-max"><CreditCard className="w-3 h-3 mr-1"/> TRANSFER</span>
      case 'CREDIT': return <span className="bg-red-100 text-red-800 border border-red-200 px-2 py-0.5 rounded text-[10px] font-bold flex items-center w-max"><User className="w-3 h-3 mr-1"/> CREDIT</span>
      default: return <span className="bg-gray-100 text-gray-800 px-2 py-0.5 rounded text-[10px] font-bold w-max">{method}</span>
    }
  }

  return (
    <div className="space-y-4 sm:space-y-6 max-w-7xl mx-auto pb-12 relative">

      {/* Action Toast */}
      {actionMessage && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[160] bg-emerald-600 text-white px-6 py-3 rounded-xl shadow-2xl font-bold text-sm animate-in fade-in flex items-center gap-2">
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
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[110] flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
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
                <button onClick={() => { setSelectedCustomerGroup(null); setSaleToEdit(null); }} className="text-gray-400 hover:text-gray-700 bg-white border border-gray-200 p-2 rounded-xl shadow-sm">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-6 bg-gray-50/50">
              {selectedCustomerGroup.sales.map((sale, sIdx) => (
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
                          <option value="CASH">CASH</option><option value="TRANSFER">TRANSFER</option><option value="CREDIT">CREDIT</option>
                        </select>
                        <select value={editStatus} onChange={e => setEditStatus(e.target.value)} className="p-1.5 bg-white border border-gray-300 rounded-lg text-xs font-bold outline-none">
                          <option value="PAID">PAID</option><option value="UNPAID">UNPAID</option>
                        </select>
                        <button onClick={handleSaveEdit} disabled={isUpdating} className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center">
                          <Check className="w-3.5 h-3.5 mr-1" /> Save
                        </button>
                        <button onClick={() => setSaleToEdit(null)} className="bg-gray-200 text-gray-700 px-3 py-1.5 rounded-lg text-xs font-bold">Cancel</button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between w-full sm:w-auto gap-4">
                        <div className="flex items-center gap-2">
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
                              <p className="font-bold text-gray-900">{item.items?.name || 'Unknown'}</p>
                              <p className="text-[10px] text-gray-400 font-mono">{item.items?.code}</p>
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-medium text-gray-600">{Number(item.quantity)}</td>
                            <td className="px-3.5 py-2.5 text-right text-gray-600">{formatETB(item.price_at_time)}</td>
                            <td className="px-3.5 py-2.5 text-right font-bold text-gray-900">{formatETB(item.price_at_time * Number(item.quantity))}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex justify-between items-center pt-1 text-xs font-bold text-gray-700">
                    <span className="text-gray-400 font-mono text-[11px]">ID: ...{sale.id.slice(-8)}</span>
                    <span>Receipt Total: <strong className="text-brand text-sm">{formatETB(sale.total_amount)}</strong></span>
                  </div>

                </div>
              ))}
            </div>

            <div className="px-4 sm:px-6 py-4 border-t border-gray-200 bg-white flex justify-between items-center shrink-0">
              <span className="text-gray-500 font-bold uppercase text-xs">Customer Lifetime Total</span>
              <span className="text-xl sm:text-2xl font-black text-brand">{formatETB(selectedCustomerGroup.total_amount)}</span>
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

      {/* ================= MAIN LEDGER VIEW ================= */}
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 bg-white p-3.5 sm:p-4 rounded-2xl border border-gray-200 shadow-sm">
        <div className="relative flex-1 max-w-lg">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-gray-400" />
          <input 
            type="text" placeholder="Search Customer by name or phone..." 
            value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 sm:pl-11 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-brand/30 focus:border-brand outline-none text-xs sm:text-sm transition-all shadow-sm"
          />
        </div>
        <button className="bg-white border border-gray-300 hover:border-brand text-gray-700 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all shadow-sm flex items-center justify-center shrink-0">
          <FileSpreadsheet className="h-4 w-4 mr-2" /> Export Ledgers
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        <div className="bg-white border border-gray-200 p-4 sm:p-5 rounded-2xl shadow-sm flex flex-col justify-center">
          <p className="text-[11px] sm:text-xs font-extrabold text-gray-500 uppercase tracking-wider mb-1 flex items-center gap-1.5"><Users className="w-3.5 h-3.5"/> Total Revenue Ledger</p>
          <p className="text-xl sm:text-3xl font-black text-brand">{formatETB(sales.reduce((sum, s) => sum + Number(s.total_amount), 0))}</p>
        </div>
        <div onClick={() => setIsTodayItemsModalOpen(true)} className="bg-brand border border-brand p-4 sm:p-5 rounded-2xl shadow-md hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer flex flex-col justify-center text-white group">
          <p className="text-[11px] sm:text-xs font-extrabold text-white/80 uppercase tracking-wider mb-1 flex items-center justify-between">
            <span className="flex items-center gap-1.5"><Package className="w-3.5 h-3.5"/> Items Sold Today</span>
            <ChevronRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
          </p>
          <p className="text-xl sm:text-3xl font-black">{formatNumber(totalItemsSoldToday)} <span className="text-xs sm:text-sm font-medium text-white/80 ml-1">Items Sold</span></p>
        </div>
      </div>

      {/* Customers Desktop Table with Quick Delete Shortcut */}
      <div className="hidden md:block bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <table className="w-full text-left text-sm text-gray-600">
          <thead className="bg-gray-50 text-gray-900 border-b border-gray-200">
            <tr>
              <th className="px-6 py-4 font-bold uppercase text-xs text-gray-500">Customer Name</th>
              <th className="px-6 py-4 font-bold uppercase text-xs text-gray-500">Phone</th>
              <th className="px-6 py-4 font-bold uppercase text-xs text-gray-500 text-center">Transactions</th>
              <th className="px-6 py-4 font-bold uppercase text-xs text-gray-500 text-right">Total Spent</th>
              <th className="px-6 py-4 font-bold uppercase text-xs text-gray-500 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filteredCustomers.length === 0 ? (
              <tr><td colSpan={5} className="px-6 py-12 text-center text-gray-500">No customers found.</td></tr>
            ) : (
              filteredCustomers.map((group) => (
                <tr key={group.id} className="hover:bg-brand/5 transition-colors group">
                  <td onClick={() => setSelectedCustomerGroup(group)} className="px-6 py-4 font-bold text-gray-900 flex items-center gap-2.5 cursor-pointer">
                    <div className="bg-brand/10 p-2 rounded-xl text-brand shrink-0"><User className="w-4 h-4"/></div>
                    <span className="truncate">{group.name}</span>
                  </td>
                  <td onClick={() => setSelectedCustomerGroup(group)} className="px-6 py-4 font-mono text-gray-500 cursor-pointer">{group.phone}</td>
                  <td onClick={() => setSelectedCustomerGroup(group)} className="px-6 py-4 text-center font-bold text-gray-900 bg-gray-50/30 cursor-pointer">{group.total_transactions}</td>
                  <td onClick={() => setSelectedCustomerGroup(group)} className="px-6 py-4 text-right font-black text-gray-900 cursor-pointer">{formatETB(group.total_amount)}</td>
                  <td className="px-6 py-4 text-right flex items-center justify-end gap-2">
                    <button onClick={() => setSelectedCustomerGroup(group)} className="text-brand inline-flex items-center font-bold text-xs bg-brand/10 hover:bg-brand hover:text-white px-3 py-1.5 rounded-lg transition-colors">
                      <Layers className="w-3.5 h-3.5 mr-1" /> View Breakdown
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
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Customers Mobile List with Quick Delete Shortcut */}
      <div className="md:hidden space-y-3">
        {filteredCustomers.length === 0 ? (
          <div className="bg-white p-8 rounded-2xl text-center text-gray-500 border border-gray-200 text-sm">No customers found.</div>
        ) : (
          filteredCustomers.map((group) => (
            <div key={group.id} className="bg-white border border-gray-200 p-4 rounded-2xl shadow-sm hover:border-brand transition-all">
              <div onClick={() => setSelectedCustomerGroup(group)} className="flex justify-between items-start gap-3 mb-3 cursor-pointer">
                <div className="truncate">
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
              <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                {group.sales.length === 1 ? (
                  <button 
                    onClick={() => setSaleToDelete(group.sales[0])} 
                    className="text-red-500 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                ) : <span className="text-xs text-gray-400">{group.sales.length} receipts</span>}
                <button 
                  onClick={() => setSelectedCustomerGroup(group)} 
                  className="ml-auto text-brand bg-brand/10 hover:bg-brand hover:text-white px-3.5 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1 transition-colors"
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