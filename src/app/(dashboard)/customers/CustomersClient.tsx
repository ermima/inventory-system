// src/app/(dashboard)/customers/CustomersClient.tsx
'use client'

import React, { useEffect, useId, useState, type FormEvent } from 'react'
import { Customer } from '@/types/database'
import { formatETB, formatNumber, formatDate } from '@/utils/formatters'
import {
  Search, Plus, Trash2, Edit, User, Phone, Mail, MapPin,
  ShoppingBag, ChevronDown, ChevronUp, Package, Calendar, AlertCircle, CheckCircle, X
} from 'lucide-react'
import ConfirmModal from '@/components/ConfirmModal'
import { addCustomer, updateCustomer, deleteCustomer } from './actions'

interface PurchasedProduct {
  id: string
  name: string
  code: string
  unit: string
  totalQuantity: number
  totalSpent: number
  lastBought: string
}

interface CustomerWithPurchases extends Customer {
  totalSpent: number
  totalOrders: number
  purchasedProducts: PurchasedProduct[]
  recentSales: {
    id: string
    total_amount: number
    created_at: string
    itemsCount: number
  }[]
}

const inputClass =
  'w-full p-2.5 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none'

/** The four customer inputs, shared by the Add and the Edit windows. */
function CustomerFields({ customer }: { customer?: Customer }) {
  const id = useId()
  return (
    <>
      <div>
        <label htmlFor={`${id}-name`} className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
        <input id={`${id}-name`} required name="name" type="text" defaultValue={customer?.name ?? ''} placeholder="e.g. Abebe Kebede" className={inputClass} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label htmlFor={`${id}-phone`} className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
          <input id={`${id}-phone`} name="phone" type="tel" defaultValue={customer?.phone ?? ''} placeholder="+251..." className={inputClass} />
        </div>
        <div>
          <label htmlFor={`${id}-email`} className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
          <input id={`${id}-email`} name="email" type="email" defaultValue={customer?.email ?? ''} placeholder="abebe@example.com" className={inputClass} />
        </div>
      </div>

      <div>
        <label htmlFor={`${id}-address`} className="block text-sm font-medium text-gray-700 mb-1">Physical Address</label>
        <textarea id={`${id}-address`} name="address" rows={3} defaultValue={customer?.address ?? ''} placeholder="Addis Ababa, Bole..." className={`${inputClass} resize-none`}></textarea>
      </div>
    </>
  )
}

function EditCustomerModal({
  customer,
  isSubmitting,
  error,
  onSubmit,
  onClose,
}: {
  customer: CustomerWithPurchases
  isSubmitting: boolean
  error: string
  onSubmit: (e: FormEvent<HTMLFormElement>) => void
  onClose: () => void
}) {
  // Escape closes the window (not while it is saving)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isSubmitting, onClose])

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[60] p-4 animate-in fade-in duration-200">
      <div role="dialog" aria-modal="true" aria-label="Edit Customer" className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90dvh] overflow-y-auto animate-in zoom-in-95 duration-200">
        <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center bg-gray-50">
          <h3 className="text-lg font-bold text-gray-900 flex items-center">
            <Edit className="w-5 h-5 mr-2 text-brand" /> Edit Customer
          </h3>
          <button type="button" onClick={onClose} disabled={isSubmitting} aria-label="Close" className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
        </div>

        <form onSubmit={onSubmit} className="p-6 space-y-4">
          {error && (
            <div role="alert" className="p-3 bg-red-50 text-red-500 text-sm rounded-lg border border-red-100">{error}</div>
          )}

          <CustomerFields customer={customer} />

          <p className="text-xs text-gray-400">
            Editing only changes the customer&apos;s details. Their purchase history is not affected.
          </p>

          <div className="mt-8 flex justify-end gap-3 pt-4 border-t border-gray-100">
            <button type="button" onClick={onClose} disabled={isSubmitting} className="px-5 py-2.5 text-gray-700 hover:bg-gray-100 rounded-lg font-medium">
              Cancel
            </button>
            <button type="submit" disabled={isSubmitting} className="px-5 py-2.5 bg-brand hover:bg-brand-hover text-white rounded-lg font-bold shadow-sm disabled:opacity-60">
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function CustomersClient({
  initialCustomers,
}: {
  initialCustomers: CustomerWithPurchases[]
  userRole?: string // still passed by page.tsx; every role can edit and delete now
}) {
  const [customers, setCustomers] = useState<CustomerWithPurchases[]>(initialCustomers)
  const [searchTerm, setSearchTerm] = useState('')
  const [expandedCustomerId, setExpandedCustomerId] = useState<string | null>(null)

  // Page-level messages
  const [pageError, setPageError] = useState('')
  const [notice, setNotice] = useState('')

  // Add modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  // Edit states
  const [customerToEdit, setCustomerToEdit] = useState<CustomerWithPurchases | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [editError, setEditError] = useState('')

  // Delete states
  const [customerToDelete, setCustomerToDelete] = useState<CustomerWithPurchases | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Search by customer name, phone, email, OR product bought!
  const filteredCustomers = customers.filter(c => {
    const term = searchTerm.toLowerCase()
    const matchesProfile =
      c.name.toLowerCase().includes(term) ||
      (c.phone && c.phone.includes(term)) ||
      (c.email && c.email.toLowerCase().includes(term))

    const matchesProduct = c.purchasedProducts.some(p =>
      p.name.toLowerCase().includes(term) ||
      p.code.toLowerCase().includes(term)
    )

    return matchesProfile || matchesProduct
  })

  const toggleExpand = (customerId: string) => {
    setExpandedCustomerId(prev => (prev === customerId ? null : customerId))
  }

  async function handleAddCustomer(e: FormEvent<HTMLFormElement>) {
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
      window.location.reload()
    }
  }

  function openEdit(customer: CustomerWithPurchases) {
    setEditError('')
    setCustomerToEdit(customer)
  }

  function closeEdit() {
    if (isEditing) return
    setCustomerToEdit(null)
    setEditError('')
  }

  async function handleEditCustomer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!customerToEdit) return
    const target = customerToEdit
    const formData = new FormData(e.currentTarget)

    setIsEditing(true)
    setEditError('')
    try {
      const result = await updateCustomer(target.id, formData)
      if (result.error || !result.customer) {
        setEditError(result.error ?? 'Something went wrong. Please try again.')
        return
      }

      // Merge the saved details into the row; purchases and totals are kept.
      const saved = result.customer as Partial<Customer>
      setCustomers(prev => prev.map(c => (c.id === target.id ? { ...c, ...saved } : c)))
      setCustomerToEdit(null)
      setPageError('')
      setNotice(`Saved changes to "${saved.name ?? target.name}".`)
    } catch {
      setEditError('Network error. Nothing was changed.')
    } finally {
      setIsEditing(false)
    }
  }

  async function confirmDelete() {
    if (!customerToDelete) return
    const target = customerToDelete
    setIsDeleting(true)
    setPageError('')
    setNotice('')

    try {
      const result = await deleteCustomer(target.id)
      if (result.error) {
        setPageError(result.error)
      } else {
        setCustomers(prev => prev.filter(c => c.id !== target.id))
        if (expandedCustomerId === target.id) setExpandedCustomerId(null)
        setNotice(`Deleted "${target.name}".`)
      }
    } catch {
      setPageError('Network error. The customer was not deleted.')
    } finally {
      setIsDeleting(false)
      setCustomerToDelete(null)
    }
  }

  return (
    <div className="space-y-6">

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={!!customerToDelete}
        title="Delete Customer Profile"
        message={
          customerToDelete
            ? `Delete "${customerToDelete.name}"? This customer has no purchases, so no sales history is affected. This cannot be undone.`
            : ''
        }
        confirmText="Yes, Delete"
        cancelText="Cancel"
        type="danger"
        isLoading={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setCustomerToDelete(null)}
      />

      {/* Messages */}
      {pageError && (
        <div role="alert" className="flex items-start justify-between gap-3 bg-red-50 border border-red-100 text-red-700 text-sm rounded-lg p-3">
          <span className="flex items-start gap-2"><AlertCircle className="h-4 w-4 mt-0.5 shrink-0" /> {pageError}</span>
          <button type="button" onClick={() => setPageError('')} aria-label="Dismiss error" className="shrink-0 text-red-400 hover:text-red-600"><X className="h-4 w-4" /></button>
        </div>
      )}
      {notice && (
        <div role="status" className="flex items-start justify-between gap-3 bg-emerald-50 border border-emerald-100 text-emerald-700 text-sm rounded-lg p-3">
          <span className="flex items-start gap-2"><CheckCircle className="h-4 w-4 mt-0.5 shrink-0" /> {notice}</span>
          <button type="button" onClick={() => setNotice('')} aria-label="Dismiss message" className="shrink-0 text-emerald-400 hover:text-emerald-600"><X className="h-4 w-4" /></button>
        </div>
      )}

      {/* Header & Search Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <div className="relative flex-1 max-w-lg w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
          <input
            type="text"
            placeholder="Search by customer name, phone, or products bought (e.g. 'Galaxy')..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none text-sm"
          />
        </div>
        <button
          onClick={() => setIsAddModalOpen(true)}
          className="w-full sm:w-auto bg-brand hover:bg-brand-hover text-white px-5 py-2.5 rounded-lg font-bold transition-all shadow-sm flex items-center justify-center text-sm"
        >
          <Plus className="h-5 w-5 mr-1.5" /> Add Customer
        </button>
      </div>

      {/* Customers & Purchases Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-600 whitespace-nowrap">
            <thead className="bg-gray-50 text-gray-900 border-b border-gray-200">
              <tr>
                <th className="px-6 py-4 font-semibold">Customer Details</th>
                <th className="px-6 py-4 font-semibold">Contact & Address</th>
                <th className="px-6 py-4 font-semibold">Lifetime Purchases</th>
                <th className="px-6 py-4 font-semibold">Products Summary</th>
                <th className="px-6 py-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                    {customers.length === 0 ? 'No customers yet.' : 'No customers found matching your search.'}
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((customer) => {
                  const isExpanded = expandedCustomerId === customer.id

                  return (
                    <React.Fragment key={customer.id}>
                      {/* Main Customer Row */}
                      <tr className={`hover:bg-gray-50/70 transition-colors ${isExpanded ? 'bg-brand-light/20' : ''}`}>
                        <td className="px-6 py-4">
                          <div className="flex items-center">
                            <div className="h-10 w-10 rounded-full bg-brand-light text-brand flex items-center justify-center font-bold mr-3 shrink-0">
                              {customer.name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-bold text-gray-900">{customer.name}</p>
                              <span className="text-xs text-gray-400">Client ID: ...{customer.id.slice(-6)}</span>
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-4 space-y-1">
                          {customer.phone && (
                            <div className="flex items-center text-xs text-gray-600">
                              <Phone className="w-3 h-3 mr-1.5 text-gray-400" /> {customer.phone}
                            </div>
                          )}
                          {customer.email && (
                            <div className="flex items-center text-xs text-gray-600">
                              <Mail className="w-3 h-3 mr-1.5 text-gray-400" /> {customer.email}
                            </div>
                          )}
                          {customer.address && (
                            <div className="flex items-center text-xs text-gray-500 max-w-xs truncate">
                              <MapPin className="w-3 h-3 mr-1.5 text-gray-400 shrink-0" /> {customer.address}
                            </div>
                          )}
                        </td>

                        <td className="px-6 py-4">
                          <p className="font-extrabold text-gray-900 text-base">{formatETB(customer.totalSpent)}</p>
                          <p className="text-xs text-gray-500 font-medium">
                            {customer.totalOrders} {customer.totalOrders === 1 ? 'order' : 'orders'} completed
                          </p>
                        </td>

                        <td className="px-6 py-4">
                          <button
                            onClick={() => toggleExpand(customer.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                              customer.purchasedProducts.length > 0
                                ? 'bg-brand/10 text-brand hover:bg-brand hover:text-white'
                                : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                            }`}
                            disabled={customer.purchasedProducts.length === 0}
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                            <span>
                              {customer.purchasedProducts.length > 0
                                ? `${customer.purchasedProducts.length} Product${customer.purchasedProducts.length > 1 ? 's' : ''} Bought`
                                : 'No purchases yet'}
                            </span>
                            {customer.purchasedProducts.length > 0 && (
                              isExpanded ? <ChevronUp className="w-3.5 h-3.5 ml-1" /> : <ChevronDown className="w-3.5 h-3.5 ml-1" />
                            )}
                          </button>
                        </td>

                        <td className="px-6 py-4 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => openEdit(customer)}
                            className="text-gray-400 hover:text-brand transition-colors p-1.5 hover:bg-brand-light rounded-lg"
                            title="Edit customer"
                            aria-label={`Edit ${customer.name}`}
                          >
                            <Edit className="h-4 w-4 inline" />
                          </button>

                          {customer.totalOrders > 0 ? (
                            // A customer with purchases is never deleted: it would erase their history.
                            <span
                              title={`Cannot delete: ${customer.name} has ${customer.totalOrders} ${customer.totalOrders === 1 ? 'order' : 'orders'}. You can edit the customer instead.`}
                              className="inline-block"
                            >
                              <button
                                type="button"
                                disabled
                                className="text-gray-300 cursor-not-allowed p-1.5 rounded-lg"
                                aria-label={`Delete ${customer.name} (not possible: has orders)`}
                              >
                                <Trash2 className="h-4 w-4 inline" />
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => { setPageError(''); setCustomerToDelete(customer) }}
                              className="text-gray-400 hover:text-red-600 transition-colors p-1.5 hover:bg-red-50 rounded-lg"
                              title="Delete customer"
                              aria-label={`Delete ${customer.name}`}
                            >
                              <Trash2 className="h-4 w-4 inline" />
                            </button>
                          )}
                        </td>
                      </tr>

                      {/* Expandable Purchased Items Drawer */}
                      {isExpanded && (
                        <tr className="bg-gray-50/80 border-y border-gray-200">
                          <td colSpan={5} className="px-8 py-5">
                            <div className="space-y-4">
                              <div className="flex items-center justify-between">
                                <h4 className="text-xs font-extrabold uppercase tracking-wider text-gray-900 flex items-center">
                                  <Package className="w-4 h-4 mr-1.5 text-brand" />
                                  Products Purchased by {customer.name}
                                </h4>
                                <span className="text-xs font-bold text-gray-500">
                                  Total Unique Items: {customer.purchasedProducts.length}
                                </span>
                              </div>

                              {/* Products Bought Grid */}
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                {customer.purchasedProducts.map((prod) => (
                                  <div key={prod.id} className="bg-white border border-gray-200 rounded-lg p-3.5 shadow-sm flex justify-between items-start">
                                    <div className="min-w-0 pr-3">
                                      <p className="font-bold text-gray-900 truncate text-sm">{prod.name}</p>
                                      <p className="font-mono text-xs text-brand">{prod.code}</p>
                                      <p className="text-[11px] text-gray-400 mt-1.5 flex items-center">
                                        <Calendar className="w-3 h-3 mr-1" /> Last: {formatDate(prod.lastBought)}
                                      </p>
                                    </div>
                                    <div className="text-right shrink-0">
                                      <span className="inline-block bg-brand-light text-brand px-2 py-0.5 rounded text-xs font-extrabold">
                                        {formatNumber(prod.totalQuantity)} {prod.unit}
                                      </span>
                                      <p className="text-xs font-extrabold text-gray-900 mt-1">
                                        {formatETB(prod.totalSpent)}
                                      </p>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Customer Modal (key resets the form for each customer) */}
      {customerToEdit && (
        <EditCustomerModal
          key={customerToEdit.id}
          customer={customerToEdit}
          isSubmitting={isEditing}
          error={editError}
          onSubmit={handleEditCustomer}
          onClose={closeEdit}
        />
      )}

      {/* Add Customer Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[60] p-4 animate-in fade-in duration-200">
          <div role="dialog" aria-modal="true" aria-label="Add Customer" className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90dvh] overflow-y-auto animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center bg-gray-50">
              <h3 className="text-lg font-bold text-gray-900 flex items-center">
                <User className="w-5 h-5 mr-2 text-brand" /> Add New Customer
              </h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
            </div>

            <form onSubmit={handleAddCustomer} className="p-6 space-y-4">
              {error && <div className="p-3 bg-red-50 text-red-500 text-sm rounded-lg border border-red-100">{error}</div>}

              <CustomerFields />

              <div className="mt-8 flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button type="button" onClick={() => setIsAddModalOpen(false)} className="px-5 py-2.5 text-gray-700 hover:bg-gray-100 rounded-lg font-medium">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="px-5 py-2.5 bg-brand hover:bg-brand-hover text-white rounded-lg font-bold shadow-sm">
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