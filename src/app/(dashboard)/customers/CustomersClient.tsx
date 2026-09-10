// src/app/(dashboard)/customers/CustomersClient.tsx
'use client'

import { useState } from 'react'
import { Customer } from '@/types/database'
import { Search, Plus, Trash2, Edit, User, Phone, Mail, MapPin } from 'lucide-react'
import ConfirmModal from '@/components/ConfirmModal'
import { addCustomer, deleteCustomer } from './actions'

export default function CustomersClient({ initialCustomers, userRole }: { initialCustomers: Customer[], userRole: string }) {
  const [customers, setCustomers] = useState<Customer[]>(initialCustomers)
  const [searchTerm, setSearchTerm] = useState('')
  
  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  // Delete states
  const [itemToDelete, setItemToDelete] = useState<string | null>(null)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const filteredCustomers = customers.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    (c.phone && c.phone.includes(searchTerm)) ||
    (c.email && c.email.toLowerCase().includes(searchTerm.toLowerCase()))
  )

  async function handleAddCustomer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setIsSubmitting(true)
    setError('')

    const formData = new FormData(e.currentTarget)
    const result = await addCustomer(formData)

    if (result.error) {
      setError(result.error)
      setIsSubmitting(false)
    } else {
      setIsAddModalOpen(false)
      setIsSubmitting(false)
      window.location.reload() // Sync with server
    }
  }

  async function confirmDelete() {
    if (!itemToDelete) return
    setIsDeleting(true)
    const result = await deleteCustomer(itemToDelete)
    
    if (result.error) {
      alert(`Error: ${result.error}`)
    } else {
      setCustomers(customers.filter(c => c.id !== itemToDelete))
    }
    
    setIsDeleting(false)
    setIsDeleteModalOpen(false)
    setItemToDelete(null)
  }

  return (
    <div className="space-y-6">
      
      {/* Delete Confirmation Modal */}
      <ConfirmModal 
        isOpen={isDeleteModalOpen}
        title="Delete Customer"
        message="Are you sure you want to remove this customer? This action cannot be undone."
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
            placeholder="Search by name, phone, or email..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none"
          />
        </div>
        <button 
          onClick={() => setIsAddModalOpen(true)}
          className="w-full sm:w-auto bg-brand hover:bg-brand-hover text-white px-5 py-2.5 rounded-lg font-medium transition-colors shadow-sm flex items-center justify-center"
        >
          <Plus className="h-5 w-5 mr-2" /> Add Customer
        </button>
      </div>

      {/* Data Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-600 whitespace-nowrap">
            <thead className="bg-gray-50 text-gray-900 border-b border-gray-200">
              <tr>
                <th className="px-6 py-4 font-semibold">Customer Name</th>
                <th className="px-6 py-4 font-semibold">Contact Info</th>
                <th className="px-6 py-4 font-semibold">Address</th>
                <th className="px-6 py-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-gray-500">
                    No customers found. Click "Add Customer" to create one.
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((customer) => (
                  <tr key={customer.id} className="hover:bg-gray-50/50 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-center">
                        <div className="h-8 w-8 rounded-full bg-brand-light text-brand flex items-center justify-center font-bold mr-3">
                          {customer.name.charAt(0).toUpperCase()}
                        </div>
                        <span className="font-medium text-gray-900">{customer.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 space-y-1">
                      {customer.phone && (
                        <div className="flex items-center text-gray-500">
                          <Phone className="w-3 h-3 mr-2" /> {customer.phone}
                        </div>
                      )}
                      {customer.email && (
                        <div className="flex items-center text-gray-500">
                          <Mail className="w-3 h-3 mr-2" /> {customer.email}
                        </div>
                      )}
                      {!customer.phone && !customer.email && <span className="text-gray-400 italic">No contact info</span>}
                    </td>
                    <td className="px-6 py-4">
                      {customer.address ? (
                        <div className="flex items-center text-gray-500 max-w-xs truncate">
                          <MapPin className="w-3 h-3 mr-2 flex-shrink-0" /> <span className="truncate">{customer.address}</span>
                        </div>
                      ) : (
                        <span className="text-gray-400 italic">No address</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right space-x-3">
                      <button className="text-gray-400 hover:text-brand transition-colors p-1">
                        <Edit className="h-5 w-5 inline" />
                      </button>
                      {/* Only show delete to ADMIN/MANAGER */}
                      {(userRole === 'ADMIN' || userRole === 'MANAGER') && (
                        <button 
                          onClick={() => { setItemToDelete(customer.id); setIsDeleteModalOpen(true); }} 
                          className="text-gray-400 hover:text-red-500 transition-colors p-1"
                        >
                          <Trash2 className="h-5 w-5 inline" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Customer Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[60] p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center bg-gray-50">
              <h3 className="text-lg font-bold text-gray-900 flex items-center">
                <User className="w-5 h-5 mr-2 text-brand" /> Add New Customer
              </h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
            </div>
            
            <form onSubmit={handleAddCustomer} className="p-6 space-y-4">
              {error && <div className="p-3 bg-red-50 text-red-500 text-sm rounded-lg border border-red-100">{error}</div>}
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
                <input required name="name" type="text" placeholder="e.g. Abebe Kebede" className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none transition-shadow" />
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
                  <input name="phone" type="tel" placeholder="e.g. +251 911..." className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none transition-shadow" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                  <input name="email" type="email" placeholder="e.g. abebe@example.com" className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none transition-shadow" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Physical Address</label>
                <textarea name="address" rows={3} placeholder="Enter full address or city..." className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none transition-shadow resize-none"></textarea>
              </div>

              <div className="mt-8 flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button type="button" onClick={() => setIsAddModalOpen(false)} className="px-5 py-2.5 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors font-medium">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="px-5 py-2.5 bg-brand hover:bg-brand-hover text-white rounded-lg transition-colors disabled:opacity-70 flex items-center font-medium">
                  {isSubmitting ? 'Saving...' : 'Save Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}