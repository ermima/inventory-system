'use client'
import { useState } from 'react'
import { Creditor } from '@/types/database'
import { Users, Plus, Trash2 } from 'lucide-react'
import { formatETB } from '@/utils/formatters'
import ConfirmModal from '@/components/ConfirmModal'
import { addCreditor, deleteCreditor } from './actions'

export default function CreditorsClient({ initialCreditors }: { initialCreditors: Creditor[] }) {
  const [creditors, setCreditors] = useState<Creditor[]>(initialCreditors)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  
  const [itemToDelete, setItemToDelete] = useState<string | null>(null)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  async function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setIsSubmitting(true)
    setError('')
    const formData = new FormData(e.currentTarget)
    const result = await addCreditor(formData)
    if (result.error) {
      setError(result.error)
      setIsSubmitting(false)
    } else {
      setIsModalOpen(false)
      setIsSubmitting(false)
      window.location.reload()
    }
  }

  async function confirmDelete() {
    if (!itemToDelete) return
    setIsDeleting(true)
    await deleteCreditor(itemToDelete)
    setCreditors(creditors.filter(c => c.id !== itemToDelete))
    setIsDeleting(false)
    setIsDeleteModalOpen(false)
    setItemToDelete(null)
  }

  const totalOwed = creditors.reduce((sum, c) => sum + Number(c.amount_owed), 0)

  return (
    <div className="space-y-6">
      <ConfirmModal 
        isOpen={isDeleteModalOpen}
        title="Delete Creditor"
        message="Are you sure you want to remove this creditor record?"
        confirmText="Yes, Delete"
        type="danger"
        isLoading={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => { setIsDeleteModalOpen(false); setItemToDelete(null); }}
      />

      <div className="flex justify-between items-center bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <div>
          <p className="text-xs text-gray-500 font-semibold uppercase">Total Outstanding Debt</p>
          <p className="text-xl font-bold text-red-600">{formatETB(totalOwed)}</p>
        </div>
        <button onClick={() => setIsModalOpen(true)} className="bg-brand hover:bg-brand-hover text-white px-4 py-2 rounded-lg font-medium transition-colors flex items-center text-sm">
          <Plus className="w-4 h-4 mr-2" /> Add Creditor
        </button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto shadow-sm">
        <table className="w-full text-left text-sm text-gray-600 whitespace-nowrap">
          <thead className="bg-gray-50 text-gray-900 border-b">
            <tr>
              <th className="px-6 py-4 font-semibold">Supplier Name</th>
              <th className="px-6 py-4 font-semibold">Contact Person</th>
              <th className="px-6 py-4 font-semibold">Phone</th>
              <th className="px-6 py-4 font-semibold">Due Date</th>
              <th className="px-6 py-4 font-semibold text-right">Amount Owed</th>
              <th className="px-6 py-4 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {creditors.length === 0 ? (
              <tr><td colSpan={6} className="px-6 py-8 text-center text-gray-500">No creditors recorded.</td></tr>
            ) : (
              creditors.map(c => (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 font-bold text-gray-900">{c.supplier_name}</td>
                  <td className="px-6 py-4">{c.contact_person || 'N/A'}</td>
                  <td className="px-6 py-4">{c.phone || 'N/A'}</td>
                  <td className="px-6 py-4">{c.due_date || 'No Date'}</td>
                  <td className="px-6 py-4 text-right font-bold text-red-600">{formatETB(c.amount_owed)}</td>
                  <td className="px-6 py-4 text-right">
                    <button onClick={() => { setItemToDelete(c.id); setIsDeleteModalOpen(true); }} className="text-red-500 hover:text-red-700">
                      <Trash2 className="w-4 h-4 inline" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md max-h-[90dvh] overflow-y-auto">
            <div className="px-6 py-4 border-b flex justify-between items-center bg-gray-50">
              <h3 className="font-bold text-gray-900">Add Creditor</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 text-2xl">&times;</button>
            </div>
            <form onSubmit={handleAdd} className="p-6 space-y-4">
              {error && <div className="p-3 bg-red-50 text-red-500 text-sm rounded-lg">{error}</div>}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Supplier Name *</label>
                <input required name="supplier_name" placeholder="e.g. Global Tech Importers" className="w-full p-2.5 border rounded-lg outline-none" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Contact Person</label>
                  <input name="contact_person" placeholder="e.g. John Doe" className="w-full p-2.5 border rounded-lg outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
                  <input name="phone" placeholder="e.g. +251..." className="w-full p-2.5 border rounded-lg outline-none" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Amount Owed (ETB) *</label>
                  <input required name="amount_owed" type="number" step="0.01" placeholder="0.00" className="w-full p-2.5 border rounded-lg outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Due Date</label>
                  <input name="due_date" type="date" className="w-full p-2.5 border rounded-lg outline-none" />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-gray-700">Cancel</button>
                <button type="submit" disabled={isSubmitting} className="px-4 py-2 bg-brand text-white rounded-lg font-medium">Save Creditor</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}