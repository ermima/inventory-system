// src/app/(dashboard)/shop/ShopClient.tsx
'use client'

import { useState, useRef, useEffect, useMemo } from 'react'
import { InventoryItem, Customer, BankAccount, StoreLocation } from '@/types/database'
import { formatETB } from '@/utils/formatters'
import { 
  Search, ShoppingCart, Plus, Minus, Trash2, User, CreditCard, 
  Banknote, UserPlus, ChevronDown, Building2, MapPin, PackageX, Calendar, Edit3
} from 'lucide-react'
import ConfirmModal from '@/components/ConfirmModal'
import { processCheckoutAction, quickAddCustomerAction } from './actions'
import { useRouter } from 'next/navigation'

interface CartItem {
  product: InventoryItem
  quantity: number | string
  customPrice: number
}

interface ShopProps {
  inventory: InventoryItem[]
  customers: Customer[]
  bankAccounts: BankAccount[]
  stores: StoreLocation[]
  assignedStore: StoreLocation | null
  userRole: string
}

export default function ShopClient({ 
  inventory, customers: initialCustomers, bankAccounts, stores, assignedStore, userRole
}: ShopProps) {
  const router = useRouter()
  
  const [searchTerm, setSearchTerm] = useState('')
  const [adminSelectedStore, setAdminSelectedStore] = useState<string>('all')
  const [cart, setCart] = useState<CartItem[]>([])
  const [customersList, setCustomersList] = useState<Customer[]>(initialCustomers)
  
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'TRANSFER' | 'CREDIT'>('CASH')
  const [selectedBank, setSelectedBank] = useState<string>('')
  const [dueDate, setDueDate] = useState<string>('')

  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [customerSearch, setCustomerSearch] = useState('')
  const dropdownRef = useRef<HTMLDivElement>(null)

  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [validationAlert, setValidationAlert] = useState<{isOpen: boolean, message: string}>({ isOpen: false, message: '' })

  const [isAddCustomerOpen, setIsAddCustomerOpen] = useState(false)
  const [isAddingCustomer, setIsAddingCustomer] = useState(false)
  const [customerError, setCustomerError] = useState('')

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) setIsDropdownOpen(false)
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const availableItems = useMemo(() => {
    return inventory.filter(item => {
      if (item.stock_quantity <= 0) return false
      if (userRole === 'ADMIN' && adminSelectedStore !== 'all') {
        if (item.store_id !== adminSelectedStore) return false
      }
      return item.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
             item.code.toLowerCase().includes(searchTerm.toLowerCase())
    })
  }, [inventory, searchTerm, adminSelectedStore, userRole])

  const filteredCustomers = customersList.filter(c => 
    c.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
    (c.phone && c.phone.includes(customerSearch))
  )

  const totalAmount = cart.reduce((sum, item) => sum + (item.customPrice * (Number(item.quantity) || 0)), 0)
  const totalCartCount = cart.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)
  const displayCartCount = Number.isInteger(totalCartCount) ? totalCartCount : totalCartCount.toFixed(2)

  const addToCart = (product: InventoryItem) => {
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id)
      if (existing) {
        const currentQty = Number(existing.quantity) || 0
        if (currentQty >= product.stock_quantity) return prev
        return prev.map(item => item.product.id === product.id ? { ...item, quantity: currentQty + 1 } : item)
      }
      return [...prev, { product, quantity: 1, customPrice: product.price }]
    })
  }

  const setExactQuantity = (id: string, val: string) => {
    setCart(prev => prev.map(item => {
      if (item.product.id === id) {
        if (val === '') return { ...item, quantity: '' } 
        const numVal = parseFloat(val)
        if (numVal > item.product.stock_quantity) {
          return { ...item, quantity: item.product.stock_quantity }
        }
        return { ...item, quantity: val }
      }
      return item
    }))
  }

  const updateQuantity = (id: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.product.id === id) {
        const currentQty = Number(item.quantity) || 0
        let newQty = currentQty + delta
        newQty = parseFloat(newQty.toFixed(3))
        if (newQty > 0 && newQty <= item.product.stock_quantity) return { ...item, quantity: newQty }
      }
      return item
    }))
  }

  const handleQuantityBlur = (id: string, currentQty: number | string) => {
    const qty = Number(currentQty)
    if (isNaN(qty) || qty <= 0) {
      setCart(prev => prev.filter(i => i.product.id !== id))
    }
  }

  const updateCustomPrice = (id: string, newPrice: string) => {
    setCart(prev => prev.map(item => {
      if (item.product.id === id) return { ...item, customPrice: Number(newPrice) || 0 }
      return item
    }))
  }

  const handleInitiateCheckout = () => {
    if (!selectedCustomer) {
      setValidationAlert({ isOpen: true, message: "A Customer is REQUIRED to complete a sale." })
      return
    }
    if (paymentMethod === 'TRANSFER' && !selectedBank) {
      setValidationAlert({ isOpen: true, message: "Please select a registered Bank Account or Telebirr." })
      return
    }
    if (cart.some(item => (Number(item.quantity) || 0) <= 0)) {
       setValidationAlert({ isOpen: true, message: "Please ensure all cart items have a valid quantity." })
       return
    }
    setIsConfirmOpen(true)
  }

  const executeCheckout = async () => {
    setIsProcessing(true)
    const result = await processCheckoutAction(
      totalAmount, cart, paymentMethod, 
      paymentMethod === 'TRANSFER' ? selectedBank : null, 
      selectedCustomer!.id, paymentMethod === 'CREDIT' ? dueDate : null
    )
    
    if (result.error) {
      setIsConfirmOpen(false)
      setIsProcessing(false)
      setValidationAlert({ isOpen: true, message: `Checkout failed: ${result.error}` })
    } else {
      setCart([])
      setSelectedCustomer(null)
      setCustomerSearch('')
      setPaymentMethod('CASH')
      setSelectedBank('')
      setDueDate('')
      setIsProcessing(false)
      setIsConfirmOpen(false)
      setSuccessMessage('Sale completed successfully!')
      setTimeout(() => setSuccessMessage(''), 3500)
      router.refresh()
    }
  }

  const handleQuickAddCustomer = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsAddingCustomer(true)
    setCustomerError('')
    
    const formData = new FormData(e.currentTarget)
    const result = await quickAddCustomerAction(formData)

    if (result.error) {
      setCustomerError(result.error)
      setIsAddingCustomer(false)
    } else if (result.customer) {
      const newCust = result.customer as Customer
      setCustomersList(prev => [...prev, newCust])
      setSelectedCustomer(newCust)
      setCustomerSearch(newCust.name)
      setIsAddCustomerOpen(false)
      setIsAddingCustomer(false)
    }
  }

  return (
    <div className="relative pb-6 lg:pb-0">
      
      {successMessage && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[70] bg-emerald-600 text-white px-6 py-3 rounded-xl shadow-2xl font-bold text-sm animate-in fade-in slide-in-from-top-4 flex items-center gap-2">
          <span>✓</span> {successMessage}
        </div>
      )}

      <ConfirmModal 
        isOpen={validationAlert.isOpen}
        title="Action Required"
        message={validationAlert.message}
        confirmText="Understood"
        cancelText="Close"
        type="danger"
        onConfirm={() => setValidationAlert({ isOpen: false, message: '' })}
        onCancel={() => setValidationAlert({ isOpen: false, message: '' })}
      />

      <ConfirmModal 
        isOpen={isConfirmOpen}
        title="Complete Sale?"
        message={`Process checkout for ${formatETB(totalAmount)} via ${paymentMethod}?`}
        confirmText="Yes, Complete Sale"
        cancelText="Cancel"
        type="warning"
        isLoading={isProcessing}
        onConfirm={executeCheckout}
        onCancel={() => setIsConfirmOpen(false)}
      />

      {isAddCustomerOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[80] p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b bg-gray-50 flex justify-between items-center">
              <h3 className="font-bold text-gray-900 flex items-center">
                <UserPlus className="w-5 h-5 mr-2 text-brand" /> Register Customer
              </h3>
              <button onClick={() => setIsAddCustomerOpen(false)} className="text-gray-400 hover:text-gray-600 text-xl">&times;</button>
            </div>
            <form onSubmit={handleQuickAddCustomer} className="p-6 space-y-4">
              {customerError && <div className="p-3 bg-red-50 text-red-500 text-sm rounded-lg">{customerError}</div>}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
                <input required name="name" type="text" placeholder="e.g. John Doe" className="w-full p-2.5 border border-gray-300 rounded-lg outline-none focus:ring-brand focus:border-brand text-sm" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
                  <input name="phone" type="tel" placeholder="+1..." className="w-full p-2.5 border border-gray-300 rounded-lg outline-none focus:ring-brand focus:border-brand text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                  <input name="email" type="email" placeholder="email@example.com" className="w-full p-2.5 border border-gray-300 rounded-lg outline-none focus:ring-brand focus:border-brand text-sm" />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button type="button" onClick={() => setIsAddCustomerOpen(false)} className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg font-medium text-sm">Cancel</button>
                <button type="submit" disabled={isAddingCustomer} className="px-5 py-2 bg-brand text-white rounded-lg font-bold text-sm shadow-sm hover:bg-brand-hover">
                  {isAddingCustomer ? 'Saving...' : 'Register'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MAIN LAYOUT: VERTICAL SPLIT (PRODUCTS TOP, CART BOTTOM) */}
      <div className="flex flex-col gap-4 h-[calc(100vh-6rem)] lg:h-[calc(100vh-8.5rem)]">
        
        {/* TOP SECTION: PRODUCTS GRID */}
        <div className="flex-1 flex flex-col bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden min-h-[300px]">
          {/* Header & Search */}
          <div className="p-3 sm:p-4 border-b border-gray-200 bg-gray-50/50 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between shrink-0">
            <div className="relative flex-1 max-w-lg">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input 
                type="text" 
                placeholder="Search items by name or code..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none text-xs sm:text-sm bg-white shadow-sm"
              />
            </div>
            <div className="flex items-center gap-3">
              {userRole === 'ADMIN' && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <Building2 className="h-4 w-4 text-brand shrink-0" />
                  <select 
                    value={adminSelectedStore}
                    onChange={(e) => setAdminSelectedStore(e.target.value)}
                    className="rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs font-bold text-gray-800 outline-none focus:border-brand w-full sm:w-auto shadow-sm"
                  >
                    <option value="all">All Branches</option>
                    {stores.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
              )}
              {userRole !== 'ADMIN' && assignedStore && (
                <div className="shrink-0 flex items-center gap-1.5 bg-brand-light text-brand px-3 py-1.5 rounded-lg border border-brand/20 text-xs font-bold w-max">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>{assignedStore.name}</span>
                </div>
              )}
            </div>
          </div>
          
          {/* Products List (Scrollable with Hidden Scrollbar) */}
          <div className="flex-1 overflow-y-auto p-3 sm:p-4 bg-gray-50/30 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none']">
            {availableItems.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-gray-400 py-16 text-center">
                <PackageX className="w-12 h-12 text-gray-300 mb-2" />
                <p className="font-bold text-gray-700 text-sm sm:text-base">No items available in stock</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
                {availableItems.map(item => (
                  <div 
                    key={item.id} 
                    onClick={() => addToCart(item)}
                    className="border border-gray-200 rounded-xl p-3 sm:p-4 cursor-pointer hover:border-brand hover:shadow-md transition-all active:scale-95 bg-white group flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex justify-between items-start mb-1 gap-1">
                        <span className="text-[11px] text-gray-400 font-mono truncate">{item.code}</span>
                        {item.stores?.name && (
                          <span className="text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded font-medium truncate max-w-[85px]">
                            {item.stores.name}
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-gray-900 leading-tight mb-2 group-hover:text-brand text-xs sm:text-sm line-clamp-2">
                        {item.name}
                      </h3>
                    </div>
                    <div className="flex justify-between items-end mt-3 pt-2 border-t border-gray-100">
                      <span className="font-extrabold text-gray-900 text-xs sm:text-sm">{formatETB(item.price)}</span>
                      <span className="text-[10px] sm:text-[11px] font-bold px-2 py-0.5 bg-brand-light text-brand rounded-md">
                        Stock: {item.stock_quantity}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* BOTTOM SECTION: CART & CHECKOUT (Fixed at bottom) */}
        <div className="w-full flex flex-col lg:flex-row bg-white rounded-xl border border-gray-200 shadow-[0_-4px_10px_-4px_rgba(0,0,0,0.05)] overflow-hidden shrink-0 z-10 lg:h-[280px]">
          
          {/* Left Side: Cart Items List */}
          <div className="flex-1 flex flex-col border-b lg:border-b-0 lg:border-r border-gray-200 bg-gray-50/40">
            <div className="p-3 border-b border-gray-200 bg-gray-900 text-white flex justify-between items-center shrink-0">
              <h2 className="font-bold flex items-center text-sm">
                <ShoppingCart className="mr-2 h-4 w-4 text-brand" /> Current Sale Cart
              </h2>
              <span className="bg-white/20 px-2 py-0.5 rounded text-xs font-bold">
                {cart.length} items ({displayCartCount} qty)
              </span>
            </div>

            {/* Cart Items Area (Scrollable with Hidden Scrollbar) */}
            <div className="flex-1 overflow-y-auto p-3 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none'] min-h-[150px] max-h-[40vh] lg:max-h-none">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-gray-400 p-4 text-center">
                  <ShoppingCart className="h-8 w-8 mb-2 opacity-20" />
                  <p className="text-xs sm:text-sm">Cart is empty. Tap items to add them.</p>
                </div>
              ) : (
                <ul className="space-y-2">
                  {cart.map(item => (
                    <li key={item.product.id} className="p-3 bg-white flex flex-col lg:flex-row lg:items-center justify-between gap-3 border border-gray-100 rounded-xl shadow-sm">
                      <div className="flex-1 flex justify-between lg:justify-start items-center gap-3">
                        <span className="font-bold text-gray-900 line-clamp-1 text-sm">{item.product.name}</span>
                        <div className="flex items-center gap-1 bg-gray-50 border border-gray-200 rounded-md px-1.5 focus-within:ring-2 focus-within:ring-brand focus-within:border-transparent shrink-0">
                          <Edit3 className="w-3 h-3 text-gray-400" />
                          <input 
                            type="number" 
                            min="0"
                            step="0.01"
                            value={item.customPrice === 0 ? '' : item.customPrice}
                            onChange={(e) => updateCustomPrice(item.product.id, e.target.value)}
                            className="w-16 text-right font-extrabold text-brand bg-transparent outline-none text-sm py-1"
                          />
                          <span className="text-[10px] font-bold text-gray-500">ETB</span>
                        </div>
                      </div>
                      
                      <div className="flex items-center justify-between lg:justify-end gap-4 w-full lg:w-auto">
                        {/* MANUAL DECIMAL INPUT FIELD */}
                        <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden bg-white shadow-sm focus-within:ring-2 focus-within:ring-brand focus-within:border-transparent shrink-0">
                          <button onClick={() => updateQuantity(item.product.id, -1)} className="p-1.5 hover:bg-gray-100 text-gray-600"><Minus className="h-3.5 w-3.5" /></button>
                          <input 
                             type="number"
                             step="any"
                             min="0"
                             max={item.product.stock_quantity}
                             value={item.quantity}
                             onChange={(e) => setExactQuantity(item.product.id, e.target.value)}
                             onBlur={() => handleQuantityBlur(item.product.id, item.quantity)}
                             className="w-14 text-center text-xs font-bold outline-none bg-transparent [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                          <button onClick={() => updateQuantity(item.product.id, 1)} className="p-1.5 hover:bg-gray-100 text-gray-600"><Plus className="h-3.5 w-3.5" /></button>
                        </div>
                        
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-xs font-bold text-gray-500 border-r border-gray-200 pr-3">
                            Sub: {formatETB(item.customPrice * (Number(item.quantity) || 0))}
                          </span>
                          <button onClick={() => setCart(prev => prev.filter(i => i.product.id !== item.product.id))} className="text-red-400 hover:text-red-600 p-1.5 hover:bg-red-50 rounded-lg transition-colors">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Right Side: Checkout Form & Actions */}
          <div className="w-full lg:w-[360px] xl:w-[400px] p-4 bg-white space-y-3.5 shrink-0 flex flex-col justify-end">
            
            {/* Customer Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <label className="text-[11px] font-bold text-gray-500 uppercase flex items-center justify-between mb-1">
                <span className="flex items-center"><User className="w-3.5 h-3.5 mr-1 text-brand" /> Customer (Required)</span>
                <button onClick={() => setIsAddCustomerOpen(true)} className="text-brand hover:text-brand-hover flex items-center font-bold text-xs">
                  <Plus className="w-3 h-3 mr-0.5" /> New
                </button>
              </label>
              
              <div 
                className="flex items-center w-full p-2.5 bg-gray-50 border border-gray-300 rounded-lg focus-within:ring-2 focus-within:ring-brand cursor-text transition-all"
                onClick={() => setIsDropdownOpen(true)}
              >
                <input 
                  type="text"
                  placeholder="Search customer by name or phone..."
                  value={customerSearch}
                  onChange={(e) => {
                    setCustomerSearch(e.target.value)
                    setSelectedCustomer(null)
                    setIsDropdownOpen(true)
                  }}
                  className="w-full bg-transparent outline-none text-xs sm:text-sm text-gray-900 placeholder-gray-400"
                />
                <ChevronDown className="w-4 h-4 text-gray-400 ml-2 shrink-0" />
              </div>

              {isDropdownOpen && (
                <div className="absolute z-30 bottom-full mb-1 w-full bg-white border border-gray-200 rounded-lg shadow-xl max-h-48 overflow-y-auto">
                  {filteredCustomers.length === 0 ? (
                    <div className="p-3 text-xs text-gray-500 text-center">No customers found.</div>
                  ) : (
                    <ul className="py-1 divide-y divide-gray-50">
                      {filteredCustomers.map(c => (
                        <li 
                          key={c.id} 
                          onClick={() => {
                            setSelectedCustomer(c)
                            setCustomerSearch(c.name)
                            setIsDropdownOpen(false)
                          }}
                          className="px-3 py-2 text-xs hover:bg-brand-light hover:text-brand cursor-pointer flex justify-between items-center"
                        >
                          <span className="font-bold text-gray-800">{c.name}</span>
                          {c.phone && <span className="text-gray-400 font-mono">{c.phone}</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Payment Method Selector */}
            <div className="grid grid-cols-3 gap-2">
              <button 
                onClick={() => setPaymentMethod('CASH')}
                className={`p-2 rounded-lg border flex items-center justify-center text-[11px] font-bold transition-all ${
                  paymentMethod === 'CASH' ? 'bg-brand text-white border-brand shadow-sm' : 'bg-gray-50 text-gray-600 border-gray-200 hover:border-brand'
                }`}
              >
                <Banknote className="w-3.5 h-3.5 mr-1" /> Cash
              </button>
              <button 
                onClick={() => setPaymentMethod('TRANSFER')}
                className={`p-2 rounded-lg border flex items-center justify-center text-[11px] font-bold transition-all ${
                  paymentMethod === 'TRANSFER' ? 'bg-brand text-white border-brand shadow-sm' : 'bg-gray-50 text-gray-600 border-gray-200 hover:border-brand'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5 mr-1" /> Transfer
              </button>
              <button 
                onClick={() => setPaymentMethod('CREDIT')}
                className={`p-2 rounded-lg border flex items-center justify-center text-[11px] font-bold transition-all ${
                  paymentMethod === 'CREDIT' ? 'bg-red-600 text-white border-red-600 shadow-sm' : 'bg-gray-50 text-gray-600 border-gray-200 hover:border-red-400'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5 mr-1" /> Credit
              </button>
            </div>

            {/* Conditional Payment Inputs */}
            <div className="min-h-[40px]">
              {paymentMethod === 'TRANSFER' && (
                <div className="animate-in fade-in slide-in-from-top-1">
                  <select 
                    value={selectedBank} 
                    onChange={e => setSelectedBank(e.target.value)}
                    className="w-full p-2 bg-brand-light/30 border border-brand/40 rounded-lg text-xs font-semibold focus:ring-brand outline-none"
                  >
                    <option value="">-- Select Bank or Telebirr --</option>
                    {bankAccounts.map(b => (
                      <option key={b.id} value={b.id}>{b.bank_name} ({b.account_number})</option>
                    ))}
                  </select>
                </div>
              )}
              {paymentMethod === 'CREDIT' && (
                <div className="animate-in fade-in slide-in-from-top-1 bg-red-50 p-2 rounded-lg border border-red-100 flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-red-800 flex items-center shrink-0">
                    <Calendar className="w-3.5 h-3.5 mr-1.5" /> Due Date:
                  </label>
                  <input 
                    type="date" 
                    value={dueDate}
                    onChange={e => setDueDate(e.target.value)}
                    className="w-full p-1.5 bg-white border border-red-200 rounded-md text-xs font-semibold focus:ring-red-500 outline-none"
                  />
                </div>
              )}
            </div>

            {/* Total and Checkout */}
            <div className="flex justify-between items-center text-sm sm:text-base font-extrabold text-gray-900 pt-2 border-t border-gray-100 mt-auto">
              <span>Total:</span>
              <span className="text-brand text-base sm:text-lg">{formatETB(totalAmount)}</span>
            </div>

            <button 
              onClick={handleInitiateCheckout}
              disabled={cart.length === 0}
              className="w-full py-3 bg-brand hover:bg-brand-hover disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed text-white font-extrabold rounded-lg shadow-sm transition-all active:scale-95 text-sm sm:text-base flex items-center justify-center shrink-0"
            >
              Complete Sale
            </button>

          </div>
        </div>
      </div>
    </div>
  )
}