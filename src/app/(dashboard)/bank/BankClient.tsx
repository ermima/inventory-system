'use client'
import { useState } from 'react'
import { BankAccount } from '@/types/database'
import { Landmark, Plus, Trash2, Search } from 'lucide-react'
import ConfirmModal from '@/components/ConfirmModal'
import { addBankAccount, deleteBankAccount } from './actions'

export default function BankClient({ initialAccounts }: { initialAccounts: BankAccount[] }) {
  const [accounts, setAccounts] = useState<BankAccount[]>(initialAccounts)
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
    const result = await addBankAccount(formData)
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
    await deleteBankAccount(itemToDelete)
    setAccounts(accounts.filter(a => a.id !== itemToDelete))
    setIsDeleting(false)
    setIsDeleteModalOpen(false)
    setItemToDelete(null)
  }

  return (
    <div className="space-y-6">
      <ConfirmModal 
        isOpen={isDeleteModalOpen}
        title="Delete Bank Account"
        message="Are you sure you want to remove this bank account record?"
        confirmText="Yes, Delete"
        type="danger"
        isLoading={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => { setIsDeleteModalOpen(false); setItemToDelete(null); }}
      />

      <div className="flex justify-between items-center bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <h2 className="font-bold text-gray-900">Registered Accounts</h2>
        <button onClick={() => setIsModalOpen(true)} className="bg-brand hover:bg-brand-hover text-white px-4 py-2 rounded-lg font-medium transition-colors flex items-center text-sm">
          <Plus className="w-4 h-4 mr-2" /> Add Bank Account
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {accounts.map(acc => (
          <div key={acc.id} className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start mb-4">
                <div className="flex items-center">
                  <div className="w-10 h-10 rounded-xl bg-brand-light text-brand flex items-center justify-center font-bold mr-3">
                    <Landmark className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-900">{acc.bank_name}</h3>
                    <p className="text-xs text-gray-500">{acc.branch || 'Main Branch'}</p>
                  </div>
                </div>
                <span className="bg-gray-100 text-gray-700 text-xs px-2 py-1 rounded font-mono">{acc.currency}</span>
              </div>
              <div className="space-y-1 text-sm text-gray-600 border-t border-gray-100 pt-4">
                <p>Account Name: <strong className="text-gray-900">{acc.account_name}</strong></p>
                <p>Account No: <strong className="font-mono text-gray-900">{acc.account_number}</strong></p>
              </div>
            </div>
            <div className="flex justify-end pt-4 border-t border-gray-100 mt-4">
              <button onClick={() => { setItemToDelete(acc.id); setIsDeleteModalOpen(true); }} className="text-red-500 hover:text-red-700 text-sm flex items-center font-medium">
                <Trash2 className="w-4 h-4 mr-1" /> Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md max-h-[90dvh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center bg-gray-50">
              <h3 className="font-bold text-gray-900">Add Bank Account</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600 text-2xl">&times;</button>
            </div>
            <form onSubmit={handleAdd} className="p-6 space-y-4">
              {error && <div className="p-3 bg-red-50 text-red-500 text-sm rounded-lg">{error}</div>}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Bank Name *</label>
                <input required name="bank_name" placeholder="e.g. Commercial Bank of Ethiopia" className="w-full p-2.5 border border-gray-300 rounded-lg outline-none focus:ring-brand focus:border-brand" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Account Name *</label>
                <input required name="account_name" placeholder="e.g. GARDA PLC" className="w-full p-2.5 border border-gray-300 rounded-lg outline-none focus:ring-brand focus:border-brand" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Account Number *</label>
                <input required name="account_number" placeholder="e.g. 1000234567890" className="w-full p-2.5 border border-gray-300 rounded-lg outline-none focus:ring-brand focus:border-brand" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Branch</label>
                  <input name="branch" placeholder="e.g. Bole" className="w-full p-2.5 border border-gray-300 rounded-lg outline-none focus:ring-brand focus:border-brand" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
                  <input name="currency" defaultValue="ETB" className="w-full p-2.5 border border-gray-300 rounded-lg outline-none focus:ring-brand focus:border-brand" />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-gray-700">Cancel</button>
                <button type="submit" disabled={isSubmitting} className="px-4 py-2 bg-brand text-white rounded-lg font-medium">{isSubmitting ? 'Saving...' : 'Save Account'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}