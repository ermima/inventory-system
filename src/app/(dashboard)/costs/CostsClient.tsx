// src/app/(dashboard)/costs/CostsClient.tsx
'use client'

import { useState } from 'react'
import { DailyCost } from '@/types/database'
import { formatETB, formatDate } from '@/utils/formatters'
import { Wallet, Plus, Trash2 } from 'lucide-react'
import ConfirmModal from '@/components/ConfirmModal'
import { addCost, deleteCost } from './actions'

export default function CostsClient({ initialCosts, isAdmin }: { initialCosts: DailyCost[], isAdmin: boolean }) {
  const [costs, setCosts] = useState<DailyCost[]>(initialCosts)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  const [itemToDelete, setItemToDelete] = useState<string | null>(null)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)

  const handleAdd = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsSubmitting(true)
    const result = await addCost(new FormData(e.currentTarget))
    if (result.error) {
      setError(result.error)
      setIsSubmitting(false)
    } else {
      window.location.reload()
    }
  }

  const confirmDelete = async () => {
    if (!itemToDelete) return
    await deleteCost(itemToDelete)
    setCosts(costs.filter(c => c.id !== itemToDelete))
    setIsDeleteModalOpen(false)
  }

  const totalCosts = costs.reduce((sum, c) => sum + Number(c.amount), 0)

  return (
    <div className="space-y-6">
      <ConfirmModal 
        isOpen={isDeleteModalOpen}
        title="Delete Expense"
        message="Are you sure you want to delete this expense record?"
        confirmText="Delete"
        type="danger"
        onConfirm={confirmDelete}
        onCancel={() => setIsDeleteModalOpen(false)}
      />

      <div className="flex justify-between items-center bg-white p-4 rounded-xl border shadow-sm">
        <div>
          <p className="text-xs text-gray-500 font-semibold uppercase">Total Expenses Recorded</p>
          <p className="text-xl font-bold text-red-600">{formatETB(totalCosts)}</p>
        </div>
        <button onClick={() => setIsModalOpen(true)} className="bg-brand text-white px-4 py-2 rounded-lg font-medium flex items-center">
          <Plus className="w-4 h-4 mr-2" /> Log Expense
        </button>
      </div>

      <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="px-6 py-4 font-semibold">Date</th>
              <th className="px-6 py-4 font-semibold">Reason / Description</th>
              {isAdmin && <th className="px-6 py-4 font-semibold">Registered By (Staff)</th>}
              <th className="px-6 py-4 font-semibold text-right">Amount</th>
              {isAdmin && <th className="px-6 py-4 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {costs.map(cost => (
              <tr key={cost.id} className="hover:bg-gray-50">
                <td className="px-6 py-4">{formatDate(cost.created_at)}</td>
                <td className="px-6 py-4 font-medium text-gray-900">{cost.reason}</td>
                {isAdmin && <td className="px-6 py-4 text-gray-500">{cost.user_email || 'Unknown'}</td>}
                <td className="px-6 py-4 text-right font-bold text-red-600">{formatETB(cost.amount)}</td>
                {isAdmin && (
                  <td className="px-6 py-4 text-right">
                    <button onClick={() => { setItemToDelete(cost.id); setIsDeleteModalOpen(true); }} className="text-red-500">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b bg-gray-50 flex justify-between">
              <h3 className="font-bold flex items-center"><Wallet className="w-5 h-5 mr-2 text-brand"/> Log Daily Expense</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 text-xl">&times;</button>
            </div>
            <form onSubmit={handleAdd} className="p-6 space-y-4">
              {error && <div className="p-3 bg-red-50 text-red-500 text-sm rounded-lg">{error}</div>}
              <div>
                <label className="block text-sm font-medium mb-1">Expense Amount (ETB) *</label>
                <input required name="amount" type="number" step="0.01" min="1" placeholder="e.g. 150.00" className="w-full p-2.5 border rounded-lg outline-none focus:ring-brand" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Reason / Description *</label>
                <textarea required name="reason" rows={3} placeholder="e.g. Transport for delivery, lunch, etc." className="w-full p-2.5 border rounded-lg outline-none focus:ring-brand resize-none"></textarea>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-gray-700">Cancel</button>
                <button type="submit" disabled={isSubmitting} className="px-4 py-2 bg-brand text-white rounded-lg">Save Expense</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}