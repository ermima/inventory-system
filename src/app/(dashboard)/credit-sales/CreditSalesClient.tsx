'use client'
import { useState } from 'react'
import { formatETB, formatDate } from '@/utils/formatters'
import { CheckCircle, AlertCircle, Calendar } from 'lucide-react'
import ConfirmModal from '@/components/ConfirmModal'
import { markSaleAsPaid } from './actions'

export default function CreditSalesClient({ initialSales }: { initialSales: any[] }) {
  const [sales, setSales] = useState(initialSales)
  const [saleToSettle, setSaleToSettle] = useState<string | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)

  const unpaidTotal = sales.filter(s => s.payment_status === 'UNPAID').reduce((sum, s) => sum + Number(s.total_amount), 0)

  const handleSettle = async () => {
    if (!saleToSettle) return
    setIsProcessing(true)
    const result = await markSaleAsPaid(saleToSettle)
    
    if (result.success) {
      setSales(sales.map(s => s.id === saleToSettle ? { ...s, payment_status: 'PAID' } : s))
    } else {
      alert("Error marking as paid: " + result.error)
    }
    setIsProcessing(false)
    setIsModalOpen(false)
    setSaleToSettle(null)
  }

  return (
    <div className="space-y-6">
      <ConfirmModal 
        isOpen={isModalOpen}
        title="Mark as Paid?"
        message="Are you sure you want to mark this credit sale as PAID? This will update the financial ledger."
        confirmText="Yes, Mark Paid"
        type="success"
        isLoading={isProcessing}
        onConfirm={handleSettle}
        onCancel={() => setIsModalOpen(false)}
      />

      <div className="bg-red-50 border border-red-100 p-6 rounded-xl flex justify-between items-center">
        <div>
          <p className="text-sm font-bold text-red-800 uppercase tracking-wider">Total Unpaid Customer Debt</p>
          <p className="text-3xl font-extrabold text-red-600 mt-1">{formatETB(unpaidTotal)}</p>
        </div>
        <AlertCircle className="w-10 h-10 text-red-300" />
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
        <table className="w-full text-left text-sm text-gray-600 whitespace-nowrap">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="px-6 py-4 font-semibold">Customer Details</th>
              <th className="px-6 py-4 font-semibold">Sale Date</th>
              <th className="px-6 py-4 font-semibold">Due Date</th>
              <th className="px-6 py-4 font-semibold text-right">Amount Owed</th>
              <th className="px-6 py-4 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {sales.length === 0 ? (
              <tr><td colSpan={5} className="px-6 py-12 text-center text-gray-500">No credit sales found.</td></tr>
            ) : (
              sales.map(sale => (
                <tr key={sale.id} className={`hover:bg-gray-50 ${sale.payment_status === 'PAID' ? 'opacity-50 bg-gray-50' : ''}`}>
                  <td className="px-6 py-4">
                    <p className="font-bold text-gray-900">{sale.customers?.name || 'Unknown'}</p>
                    <p className="text-xs text-gray-500 font-mono">Receipt: ...{sale.id.slice(-6)}</p>
                  </td>
                  <td className="px-6 py-4">{formatDate(sale.created_at)}</td>
                  <td className="px-6 py-4">
                    {sale.due_date ? (
                      <span className="flex items-center text-red-600 font-medium bg-red-50 px-2 py-1 rounded w-max text-xs">
                        <Calendar className="w-3.5 h-3.5 mr-1" /> {sale.due_date}
                      </span>
                    ) : <span className="text-gray-400 italic text-xs">No Due Date</span>}
                  </td>
                  <td className="px-6 py-4 text-right font-extrabold text-gray-900">{formatETB(sale.total_amount)}</td>
                  <td className="px-6 py-4 text-right">
                    {sale.payment_status === 'UNPAID' ? (
                      <button 
                        onClick={() => { setSaleToSettle(sale.id); setIsModalOpen(true) }}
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
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}