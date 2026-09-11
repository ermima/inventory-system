// src/app/(dashboard)/items/ItemsClient.tsx
'use client'

import { useState } from 'react'
import { InventoryItem, StoreLocation } from '@/types/database'
import { formatETB, formatNumber } from '@/utils/formatters'
import { Plus, Search, Trash2, Edit, MapPin } from 'lucide-react'
import { addItem, deleteItem } from './actions'
import ConfirmModal from '@/components/ConfirmModal'

interface ItemsClientProps {
  initialItems: InventoryItem[];
  stores: StoreLocation[];
}

export default function ItemsClient({ initialItems, stores }: ItemsClientProps) {
  const [items, setItems] = useState<InventoryItem[]>(initialItems)
  const [searchTerm, setSearchTerm] = useState('')
  
  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  // Delete states
  const [itemToDelete, setItemToDelete] = useState<string | null>(null)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const filteredItems = items.filter(item => 
    item.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    item.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (item.stores?.name && item.stores.name.toLowerCase().includes(searchTerm.toLowerCase()))
  )

  async function handleAddItem(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setIsSubmitting(true)
    setError('')

    const formData = new FormData(e.currentTarget)
    const result = await addItem(formData)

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
    await deleteItem(itemToDelete)
    setItems(items.filter(item => item.id !== itemToDelete))
    setIsDeleting(false)
    setIsDeleteModalOpen(false)
    setItemToDelete(null)
  }

  return (
    <div className="space-y-6">
      
      {/* Delete Confirmation Modal */}
      <ConfirmModal 
        isOpen={isDeleteModalOpen}
        title="Delete Item"
        message="Are you sure you want to delete this item? This action cannot be undone."
        confirmText="Yes, Delete"
        cancelText="Cancel"
        type="danger"
        isLoading={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => { setIsDeleteModalOpen(false); setItemToDelete(null); }}
      />

      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <div className="relative flex-1 max-w-md w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
          <input 
            type="text" 
            placeholder="Search items by code, name, or branch..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none"
          />
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="w-full sm:w-auto bg-brand hover:bg-brand-hover text-white px-5 py-2.5 rounded-lg font-medium transition-colors shadow-sm flex items-center justify-center"
        >
          <Plus className="h-5 w-5 mr-2" /> Add New Item
        </button>
      </div>

      {/* Data Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-600 whitespace-nowrap">
            <thead className="bg-gray-50 text-gray-900 border-b border-gray-200">
              <tr>
                <th className="px-6 py-4 font-semibold">Code & Name</th>
                <th className="px-6 py-4 font-semibold">Branch / Store</th>
                <th className="px-6 py-4 font-semibold">Type & Unit</th>
                <th className="px-6 py-4 font-semibold">Pricing</th>
                <th className="px-6 py-4 font-semibold">Stock</th>
                <th className="px-6 py-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
                    No items found.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <p className="font-bold text-gray-900">{item.name}</p>
                      <p className="text-xs text-brand font-mono mt-0.5">{item.code}</p>
                    </td>
                    <td className="px-6 py-4">
                      {item.stores?.name ? (
                        <span className="inline-flex items-center text-gray-700 bg-gray-100 px-2.5 py-1 rounded-md text-xs font-semibold">
                          <MapPin className="w-3 h-3 mr-1 text-gray-500" /> {item.stores.name}
                        </span>
                      ) : (
                        <span className="text-gray-400 italic text-xs">Unassigned</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-gray-900">{item.type}</p>
                      <span className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded-md text-xs font-medium mt-1 inline-block">
                        {item.unit}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-xs text-gray-500">Cost: {formatETB(item.cost_price)}</p>
                      <p className="font-bold text-gray-900 mt-0.5">Sell: {formatETB(item.price)}</p>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${item.stock_quantity < 10 ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                        {formatNumber(item.stock_quantity)} in stock
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right space-x-3">
                      <button className="text-gray-400 hover:text-brand transition-colors p-1">
                        <Edit className="h-5 w-5 inline" />
                      </button>
                      <button onClick={() => { setItemToDelete(item.id); setIsDeleteModalOpen(true); }} className="text-gray-400 hover:text-red-500 transition-colors p-1">
                        <Trash2 className="h-5 w-5 inline" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Item Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center bg-gray-50">
              <h3 className="text-lg font-bold text-gray-900">Add New Inventory Item</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
            </div>
            
            <form onSubmit={handleAddItem} className="p-6">
              {error && <div className="mb-4 p-3 bg-red-50 text-red-500 text-sm rounded-lg border border-red-100">{error}</div>}
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Item Code *</label>
                  <input required name="code" type="text" placeholder="e.g. ITM-001" className="w-full p-2 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Item Name *</label>
                  <input required name="name" type="text" placeholder="e.g. KELER" className="w-full p-2 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none" />
                </div>
                
                {/* BRANCH SELECTION */}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Assign to Branch / Store *</label>
                  <select required name="store_id" className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none bg-white">
                    <option value="">-- Select Store Branch --</option>
                    {stores.map(store => (
                      <option key={store.id} value={store.id}>{store.name} ({store.location})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Type/Category</label>
                  <input required name="type" type="text" placeholder="e.g. GROCERY" className="w-full p-2 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Unit</label>
                  <input required name="unit" type="text" placeholder="e.g. Pcs, Kg, Box" className="w-full p-2 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Cost Price (ETB)</label>
                  <input required name="cost_price" type="number" step="0.01" min="0" className="w-full p-2 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Selling Price (ETB)</label>
                  <input required name="price" type="number" step="0.01" min="0" className="w-full p-2 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none" />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Initial Stock Quantity</label>
                  <input required name="stock_quantity" type="number" min="0" className="w-full p-2 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none" />
                </div>
              </div>

              <div className="mt-8 flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors font-medium">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="px-5 py-2 bg-brand hover:bg-brand-hover text-white rounded-lg transition-colors disabled:opacity-70 flex items-center font-medium">
                  {isSubmitting ? 'Saving...' : 'Save Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}