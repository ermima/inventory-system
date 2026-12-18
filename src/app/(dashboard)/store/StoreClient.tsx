// src/app/(dashboard)/store/StoreClient.tsx
'use client'

import { useState } from 'react'
import { StoreLocation } from '@/types/database'
import { Search, Plus, Trash2, Edit, Store, MapPin, User, Phone, CheckCircle2, XCircle } from 'lucide-react'
import ConfirmModal from '@/components/ConfirmModal'
import { addStore, deleteStore } from './actions'

export default function StoreClient({ initialStores, userRole }: { initialStores: StoreLocation[], userRole: string }) {
  const [stores, setStores] = useState<StoreLocation[]>(initialStores)
  const [searchTerm, setSearchTerm] = useState('')
  
  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  // Delete states
  const [itemToDelete, setItemToDelete] = useState<string | null>(null)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const filteredStores = stores.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    s.location.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (s.manager_name && s.manager_name.toLowerCase().includes(searchTerm.toLowerCase()))
  )

  async function handleAddStore(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setIsSubmitting(true)
    setError('')

    const formData = new FormData(e.currentTarget)
    const result = await addStore(formData)

    if (result.error) {
      setError(result.error)
      setIsSubmitting(false)
    } else {
      setIsAddModalOpen(false)
      setIsSubmitting(false)
      window.location.reload()
    }
  }

  async function confirmDelete() {
    if (!itemToDelete) return
    setIsDeleting(true)
    const result = await deleteStore(itemToDelete)
    
    if (result.error) {
      alert(`Error: ${result.error}`)
    } else {
      setStores(stores.filter(s => s.id !== itemToDelete))
    }
    
    setIsDeleting(false)
    setIsDeleteModalOpen(false)
    setItemToDelete(null)
  }

  const canManage = userRole === 'ADMIN' || userRole === 'MANAGER'

  return (
    <div className="space-y-6">
      
      {/* Delete Confirmation Modal */}
      <ConfirmModal 
        isOpen={isDeleteModalOpen}
        title="Delete Store Location"
        message="Are you sure you want to delete this store branch? This action cannot be undone."
        confirmText="Yes, Delete"
        cancelText="Cancel"
        type="danger"
        isLoading={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => { setIsDeleteModalOpen(false); setItemToDelete(null); }}
      />

      {/* Header & Search */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <div className="relative flex-1 max-w-md w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
          <input 
            type="text" 
            placeholder="Search store name, location, or manager..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none"
          />
        </div>
        {canManage && (
          <button 
            onClick={() => setIsAddModalOpen(true)}
            className="w-full sm:w-auto bg-brand hover:bg-brand-hover text-white px-5 py-2.5 rounded-lg font-medium transition-colors shadow-sm flex items-center justify-center"
          >
            <Plus className="h-5 w-5 mr-2" /> Add Store Branch
          </button>
        )}
      </div>

      {/* Store Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredStores.length === 0 ? (
          <div className="col-span-full bg-white rounded-xl border border-gray-200 p-12 text-center text-gray-500 shadow-sm">
            No store branches found. Click "Add Store Branch" to create one.
          </div>
        ) : (
          filteredStores.map((store) => (
            <div key={store.id} className="bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow p-6 flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center">
                    <div className="w-10 h-10 rounded-xl bg-brand-light text-brand flex items-center justify-center font-bold mr-3">
                      <Store className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900 text-lg">{store.name}</h3>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${store.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                        {store.is_active ? <CheckCircle2 className="w-3 h-3 mr-1" /> : <XCircle className="w-3 h-3 mr-1" />}
                        {store.is_active ? 'Active Branch' : 'Inactive'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 text-sm text-gray-600 mb-6 border-t border-gray-100 pt-4">
                  <div className="flex items-center">
                    <MapPin className="w-4 h-4 mr-2 text-gray-400 flex-shrink-0" /> 
                    <span>{store.location}</span>
                  </div>
                  <div className="flex items-center">
                    <User className="w-4 h-4 mr-2 text-gray-400 flex-shrink-0" /> 
                    <span>Manager: <strong className="text-gray-800">{store.manager_name || 'Not Assigned'}</strong></span>
                  </div>
                  <div className="flex items-center">
                    <Phone className="w-4 h-4 mr-2 text-gray-400 flex-shrink-0" /> 
                    <span>{store.phone || 'No phone provided'}</span>
                  </div>
                </div>
              </div>

              {canManage && (
                <div className="flex justify-end gap-2 pt-4 border-t border-gray-100">
                  <button className="px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 border border-gray-200 rounded-lg transition-colors flex items-center">
                    <Edit className="w-4 h-4 mr-1.5 text-gray-500" /> Edit
                  </button>
                  <button 
                    onClick={() => { setItemToDelete(store.id); setIsDeleteModalOpen(true); }}
                    className="px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 border border-red-200 rounded-lg transition-colors flex items-center"
                  >
                    <Trash2 className="w-4 h-4 mr-1.5" /> Delete
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Add Store Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[60] p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90dvh] overflow-y-auto animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center bg-gray-50">
              <h3 className="text-lg font-bold text-gray-900 flex items-center">
                <Store className="w-5 h-5 mr-2 text-brand" /> Add New Store Branch
              </h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
            </div>
            
            <form onSubmit={handleAddStore} className="p-6 space-y-4">
              {error && <div className="p-3 bg-red-50 text-red-500 text-sm rounded-lg border border-red-100">{error}</div>}
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Store / Branch Name *</label>
                <input required name="name" type="text" placeholder="e.g. Bole Main Branch" className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none" />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Physical Location / Address *</label>
                <input required name="location" type="text" placeholder="e.g. Bole Road, Addis Ababa" className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none" />
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Manager Name</label>
                  <input name="manager_name" type="text" placeholder="e.g. Dawit Tadesse" className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
                  <input name="phone" type="tel" placeholder="e.g. +251 911..." className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none" />
                </div>
              </div>

              <div className="flex items-center pt-2">
                <input defaultChecked id="is_active" name="is_active" type="checkbox" className="w-4 h-4 text-brand border-gray-300 rounded focus:ring-brand" />
                <label htmlFor="is_active" className="ml-2 block text-sm font-medium text-gray-700">Active Store Branch</label>
              </div>

              <div className="mt-8 flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button type="button" onClick={() => setIsAddModalOpen(false)} className="px-5 py-2.5 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors font-medium">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="px-5 py-2.5 bg-brand hover:bg-brand-hover text-white rounded-lg transition-colors disabled:opacity-70 flex items-center font-medium">
                  {isSubmitting ? 'Saving...' : 'Save Store'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}