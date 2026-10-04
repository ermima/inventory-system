// src/app/(dashboard)/shop/ShopClient.tsx
'use client'

import { useState, useRef, useEffect, useMemo } from 'react'
import { InventoryItem, Customer, BankAccount, StoreLocation } from '@/types/database'
import { formatETB } from '@/utils/formatters'
import { 
  Search, ShoppingCart, Plus, Minus, Trash2, User, CreditCard, 
  Banknote, UserPlus, ChevronDown, Building2, MapPin, PackageX, Calendar, Edit3, X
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

  // Handle clicking outside of customer dropdown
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
  const displayCartCount = Number(totalCartCount.toFixed(3))

  const addToCart = (product: InventoryItem) => {
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id)
      if (existing) {
        const currentQty = Number(existing.quantity) || 0
        if (currentQty >= product.stock_quantity) return prev
        let newQty = currentQty + 1;
        if (newQty > product.stock_quantity) newQty = product.stock_quantity;
        return prev.map(item => item.product.id === product.id ? { ...item, quantity: newQty } : item)
      }
      const initialQty = product.stock_quantity >= 1 ? 1 : product.stock_quantity;
      return [...prev, { product, quantity: initialQty, customPrice: product.price }]
    })
  }

  const setExactQuantity = (id: string, val: string) => {
    setCart(prev => prev.map(item => {
      if (item.product.id === id) {
        let sanitized = val.replace(/[^0-9.]/g, '');
        const dotCount = (sanitized.match(/\./g) || []).length;
        if (dotCount > 1) sanitized = sanitized.substring(0, sanitized.lastIndexOf('.'));
        if (sanitized === '') return { ...item, quantity: '' };
        if (sanitized === '.') return { ...item, quantity: '0.' };
        const numVal = parseFloat(sanitized);
        if (numVal > item.product.stock_quantity) return { ...item, quantity: item.product.stock_quantity.toString() };
        return { ...item, quantity: sanitized };
      }
      return item
    }))
  }

  const updateQuantity = (id: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.product.id === id) {
        const currentQty = Number(item.quantity) || 0
        let newQty = parseFloat((currentQty + delta).toFixed(3))
        if (newQty > 0 && newQty <= item.product.stock_quantity) return { ...item, quantity: newQty }
        else if (newQty > item.product.stock_quantity) return { ...item, quantity: item.product.stock_quantity }
      }
      return item
    }))
  }

  const handleQuantityBlur = (id: string, currentQty: number | string) => {
    const qty = Number(currentQty)
    if (isNaN(qty) || qty <= 0) {
      setCart(prev => prev.filter(i => i.product.id !== id))
    } else {
      setCart(prev => prev.map(item => item.product.id === id ? { ...item, quantity: Number(qty.toFixed(3)).toString() } : item))
    }
  }

  const updateCustomPrice = (id: string, newPrice: string) => {
    setCart(prev => prev.map(item => {
      if (item.product.id === id) return { ...item, customPrice: Number(newPrice) || 0 }
      return item
    }))
  }

  const handleInitiateCheckout = () => {
    if (!selectedCustomer) return setValidationAlert({ isOpen: true, message: "A Customer is REQUIRED to complete a sale." })
    if (paymentMethod === 'TRANSFER' && !selectedBank) return setValidationAlert({ isOpen: true, message: "Please select a registered Bank Account or Telebirr." })
    if (paymentMethod === 'CREDIT' && !dueDate) return setValidationAlert({ isOpen: true, message: "Due Date is REQUIRED for Credit sales." })
    if (cart.length === 0 || cart.some(item => (Number(item.quantity) || 0) <= 0)) return setValidationAlert({ isOpen: true, message: "Please ensure your cart has valid items." })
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
      setCustomerSearch('')
      setIsAddCustomerOpen(false)
      setIsAddingCustomer(false)
    }
  }

  return (
    <div className="relative">
      
      {/* GLOBAL MODALS (Placed outside main layout flow to prevent clipping) */}
      {successMessage && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[100] bg-emerald-600 text-white px-6 py-3 rounded-xl shadow-2xl font-bold text-sm animate-in fade-in slide-in-from-top-4 flex items-center gap-2">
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
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50 flex justify-between items-center">
              <h3 className="font-bold text-gray-900 flex items-center text-lg">
                <UserPlus className="w-5 h-5 mr-2 text-brand" /> Register Customer
              </h3>
              <button onClick={() => setIsAddCustomerOpen(false)} className="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-md hover:bg-gray-200">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleQuickAddCustomer} className="p-6 space-y-4">
              {customerError && <div className="p-3 bg-red-50 text-red-600 border border-red-100 font-medium text-sm rounded-lg">{customerError}</div>}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Full Name *</label>
                <input required name="name" type="text" placeholder="e.g. John Doe" className="w-full p-3 border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-brand/50 focus:border-brand text-sm transition-all" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Phone Number</label>
                  <input name="phone" type="tel" placeholder="+251..." className="w-full p-3 border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-brand/50 focus:border-brand text-sm transition-all" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Email Address</label>
                  <input name="email" type="email" placeholder="email@example.com" className="w-full p-3 border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-brand/50 focus:border-brand text-sm transition-all" />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-6 border-t border-gray-100 mt-6">
                <button type="button" onClick={() => setIsAddCustomerOpen(false)} className="px-5 py-2.5 text-gray-700 hover:bg-gray-100 rounded-xl font-bold text-sm transition-colors">Cancel</button>
                <button type="submit" disabled={isAddingCustomer} className="px-6 py-2.5 bg-brand text-white rounded-xl font-bold text-sm shadow-md hover:bg-brand-hover hover:shadow-lg transition-all disabled:opacity-70">
                  {isAddingCustomer ? 'Saving...' : 'Register Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MAIN ENTERPRISE LAYOUT: HORIZONTAL SPLIT ON DESKTOP */}
      <div className="flex flex-col lg:flex-row gap-4 h-[calc(100vh-140px)] min-h-[600px]">
        
        {/* LEFT PANEL: PRODUCTS INVENTORY */}
        <div className="flex-1 flex flex-col bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden h-full">
          {/* Products Header & Search */}
          <div className="p-4 border-b border-gray-200 bg-gray-50 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between shrink-0">
            <div className="relative flex-1 max-w-lg">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input 
                type="text" 
                placeholder="Search inventory..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-brand/30 focus:border-brand outline-none text-sm bg-white shadow-sm transition-all"
              />
            </div>
            <div className="flex items-center gap-3">
              {userRole === 'ADMIN' && (
                <div className="flex items-center gap-2 shrink-0 bg-white border border-gray-300 rounded-xl px-3 py-2 shadow-sm focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/30 transition-all">
                  <Building2 className="h-4 w-4 text-brand" />
                  <select 
                    value={adminSelectedStore}
                    onChange={(e) => setAdminSelectedStore(e.target.value)}
                    className="bg-transparent text-sm font-bold text-gray-800 outline-none w-full sm:w-auto cursor-pointer"
                  >
                    <option value="all">All Branches</option>
                    {stores.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
              )}
              {userRole !== 'ADMIN' && assignedStore && (
                <div className="shrink-0 flex items-center gap-1.5 bg-brand-light text-brand px-4 py-2.5 rounded-xl border border-brand/20 text-sm font-bold shadow-sm">
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span>{assignedStore.name}</span>
                </div>
              )}
            </div>
          </div>
          
          {/* Products Grid Area (Scrollable) */}
          <div className="flex-1 overflow-y-auto p-4 bg-gray-50/50 [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full">
            {availableItems.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-gray-400 p-8 text-center">
                <PackageX className="w-16 h-16 text-gray-300 mb-4" />
                <p className="font-bold text-gray-700 text-lg">No items available</p>
                <p className="text-sm mt-1">Try adjusting your search or branch filter.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3 sm:gap-4">
                {availableItems.map(item => (
                  <div 
                    key={item.id} 
                    onClick={() => addToCart(item)}
                    className="bg-white border border-gray-200 rounded-2xl p-4 cursor-pointer hover:border-brand hover:shadow-lg transition-all active:scale-95 group flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex justify-between items-start mb-2 gap-2">
                        <span className="text-[11px] text-gray-500 font-mono bg-gray-100 px-1.5 py-0.5 rounded truncate">{item.code}</span>
                        {item.stores?.name && (
                          <span className="text-[10px] bg-brand/10 text-brand px-1.5 py-0.5 rounded font-bold truncate max-w-[85px]">
                            {item.stores.name}
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-gray-900 leading-tight mb-2 group-hover:text-brand text-sm line-clamp-2">
                        {item.name}
                      </h3>
                    </div>
                    <div className="flex justify-between items-end mt-4 pt-3 border-t border-gray-100">
                      <span className="font-extrabold text-gray-900 text-base">{formatETB(item.price)}</span>
                      <span className="text-xs font-bold px-2 py-1 bg-gray-100 text-gray-600 rounded-md">
                        Qty: {item.stock_quantity}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT PANEL: ENTERPRISE CHECKOUT CART */}
        <div className="w-full lg:w-[400px] xl:w-[450px] flex flex-col bg-white rounded-2xl border border-gray-200 shadow-xl overflow-hidden shrink-0 h-full">
          
          {/* Order Header */}
          <div className="p-4 border-b border-gray-200 bg-gray-900 text-white flex justify-between items-center shrink-0">
            <h2 className="font-bold flex items-center text-base">
              <ShoppingCart className="mr-2 h-5 w-5 text-brand" /> Current Sale
            </h2>
            <div className="flex items-center gap-2">
              <button 
                onClick={() => { setCart([]); setSelectedCustomer(null); }}
                className="text-xs font-bold bg-white/10 hover:bg-white/20 text-white px-2 py-1 rounded transition-colors"
              >
                Clear All
              </button>
            </div>
          </div>

          {/* Customer Selection Box */}
          <div className="p-4 border-b border-gray-100 bg-gray-50 shrink-0">
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-extrabold text-gray-500 uppercase tracking-wider flex items-center">
                <User className="w-4 h-4 mr-1.5 text-brand" /> Customer details
              </label>
              {!selectedCustomer && (
                <button onClick={() => setIsAddCustomerOpen(true)} className="text-brand hover:text-brand-hover flex items-center font-bold text-xs bg-brand/10 px-2 py-1 rounded-md transition-colors">
                  <Plus className="w-3 h-3 mr-1" /> New Customer
                </button>
              )}
            </div>

            {selectedCustomer ? (
              // Selected State
              <div className="flex items-center justify-between bg-brand/5 border border-brand/20 p-3 rounded-xl shadow-sm">
                <div>
                  <p className="font-bold text-brand text-sm flex items-center gap-2">
                    {selectedCustomer.name} <span className="bg-brand text-white text-[10px] px-1.5 py-0.5 rounded">Selected</span>
                  </p>
                  {selectedCustomer.phone && <p className="text-xs text-gray-500 mt-0.5 font-mono">{selectedCustomer.phone}</p>}
                </div>
                <button onClick={() => setSelectedCustomer(null)} className="p-2 hover:bg-red-50 text-red-400 hover:text-red-600 rounded-lg transition-colors" title="Remove Customer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              // Search State (Dropdown drops DOWN seamlessly because Right Panel is tall)
              <div className="relative" ref={dropdownRef}>
                <div 
                  className="flex items-center w-full p-3 bg-white border border-gray-300 rounded-xl focus-within:ring-2 focus-within:ring-brand/30 focus-within:border-brand cursor-text transition-all shadow-sm"
                  onClick={() => setIsDropdownOpen(true)}
                >
                  <Search className="w-4 h-4 text-gray-400 mr-2 shrink-0" />
                  <input 
                    type="text"
                    placeholder="Search by name or phone..."
                    value={customerSearch}
                    onChange={(e) => {
                      setCustomerSearch(e.target.value)
                      setIsDropdownOpen(true)
                    }}
                    className="w-full bg-transparent outline-none text-sm text-gray-900 placeholder-gray-400"
                  />
                  <ChevronDown className="w-4 h-4 text-gray-400 ml-2 shrink-0" />
                </div>

                {isDropdownOpen && (
                  <div className="absolute z-50 top-full left-0 right-0 mt-2 bg-white border border-gray-200 rounded-xl shadow-2xl max-h-60 overflow-y-auto animate-in fade-in slide-in-from-top-2">
                    {filteredCustomers.length === 0 ? (
                      <div className="p-4 text-sm text-gray-500 text-center">No matching customers found.</div>
                    ) : (
                      <ul className="py-2 divide-y divide-gray-50">
                        {filteredCustomers.map(c => (
                          <li 
                            key={c.id} 
                            // Using onMouseDown instead of onClick prevents input blur from closing before click registers
                            onMouseDown={(e) => {
                              e.preventDefault()
                              setSelectedCustomer(c)
                              setCustomerSearch('')
                              setIsDropdownOpen(false)
                            }}
                            className="px-4 py-3 text-sm hover:bg-brand-light hover:text-brand cursor-pointer flex justify-between items-center transition-colors group"
                          >
                            <span className="font-bold text-gray-800 group-hover:text-brand">{c.name}</span>
                            {c.phone && <span className="text-gray-400 font-mono text-xs">{c.phone}</span>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Cart Items Area (Scrollable) */}
          <div className="flex-1 overflow-y-auto p-4 [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:bg-gray-200 [&::-webkit-scrollbar-thumb]:rounded-full bg-gray-50/30">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-gray-400 opacity-60">
                <ShoppingCart className="h-12 w-12 mb-3" />
                <p className="text-sm font-medium">Cart is empty</p>
                <p className="text-xs mt-1">Select items from the left to begin.</p>
              </div>
            ) : (
              <ul className="space-y-3">
                {cart.map(item => (
                  <li key={item.product.id} className="p-3.5 bg-white flex flex-col gap-3 border border-gray-200 rounded-xl shadow-sm hover:shadow-md transition-all">
                    
                    {/* Item Name & Editable Price */}
                    <div className="flex justify-between items-start gap-2">
                      <span className="font-bold text-gray-900 text-sm leading-tight flex-1">{item.product.name}</span>
                      <div className="flex items-center gap-1 bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 focus-within:ring-2 focus-within:ring-brand/30 focus-within:border-brand shrink-0">
                        <Edit3 className="w-3.5 h-3.5 text-gray-400" />
                        <input 
                          type="number" 
                          min="0" step="0.01"
                          value={item.customPrice === 0 ? '' : item.customPrice}
                          onChange={(e) => updateCustomPrice(item.product.id, e.target.value)}
                          className="w-16 text-right font-extrabold text-brand bg-transparent outline-none text-sm"
                        />
                      </div>
                    </div>
                    
                    {/* Controls & Subtotal */}
                    <div className="flex items-center justify-between">
                      {/* Quantity Control */}
                      <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden bg-white shadow-sm shrink-0">
                        <button onClick={() => updateQuantity(item.product.id, -1)} className="p-2 hover:bg-gray-100 text-gray-600 transition-colors"><Minus className="h-4 w-4" /></button>
                        <input 
                           type="text"
                           inputMode="decimal"
                           value={item.quantity}
                           onChange={(e) => setExactQuantity(item.product.id, e.target.value)}
                           onBlur={() => handleQuantityBlur(item.product.id, item.quantity)}
                           className="w-14 text-center text-sm font-bold outline-none bg-transparent"
                        />
                        <button onClick={() => updateQuantity(item.product.id, 1)} className="p-2 hover:bg-gray-100 text-gray-600 transition-colors"><Plus className="h-4 w-4" /></button>
                      </div>
                      
                      {/* Subtotal & Trash */}
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="flex flex-col items-end pr-3 border-r border-gray-200">
                          <span className="text-[10px] text-gray-400 font-bold uppercase">Subtotal</span>
                          <span className="text-sm font-black text-gray-800">
                            {formatETB(item.customPrice * (Number(item.quantity) || 0))}
                          </span>
                        </div>
                        <button onClick={() => setCart(prev => prev.filter(i => i.product.id !== item.product.id))} className="text-red-400 hover:text-red-600 p-2 hover:bg-red-50 rounded-lg transition-colors">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Payment & Checkout Section (Bottom Fixed) */}
          <div className="p-4 bg-white border-t border-gray-200 shadow-[0_-4px_15px_-5px_rgba(0,0,0,0.05)] shrink-0 z-10">
            
            <label className="text-xs font-extrabold text-gray-500 uppercase tracking-wider mb-2 block">
              Payment Method
            </label>
            <div className="grid grid-cols-3 gap-2 mb-4">
              <button 
                onClick={() => setPaymentMethod('CASH')}
                className={`p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1 text-xs font-bold transition-all ${
                  paymentMethod === 'CASH' ? 'bg-brand text-white border-brand shadow-md transform scale-[1.02]' : 'bg-gray-50 text-gray-600 border-gray-200 hover:border-brand hover:bg-brand/5'
                }`}
              >
                <Banknote className="w-5 h-5" /> Cash
              </button>
              <button 
                onClick={() => setPaymentMethod('TRANSFER')}
                className={`p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1 text-xs font-bold transition-all ${
                  paymentMethod === 'TRANSFER' ? 'bg-brand text-white border-brand shadow-md transform scale-[1.02]' : 'bg-gray-50 text-gray-600 border-gray-200 hover:border-brand hover:bg-brand/5'
                }`}
              >
                <CreditCard className="w-5 h-5" /> Transfer
              </button>
              <button 
                onClick={() => setPaymentMethod('CREDIT')}
                className={`p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1 text-xs font-bold transition-all ${
                  paymentMethod === 'CREDIT' ? 'bg-red-600 text-white border-red-600 shadow-md transform scale-[1.02]' : 'bg-gray-50 text-gray-600 border-gray-200 hover:border-red-400 hover:bg-red-50'
                }`}
              >
                <UserPlus className="w-5 h-5" /> Credit
              </button>
            </div>

            {/* Conditional Payment Inputs */}
            <div className="mb-4">
              {paymentMethod === 'TRANSFER' && (
                <div className="animate-in fade-in slide-in-from-top-1">
                  <select 
                    value={selectedBank} 
                    onChange={e => setSelectedBank(e.target.value)}
                    className="w-full p-2.5 bg-brand/5 border border-brand/30 rounded-xl text-sm font-bold focus:ring-2 focus:ring-brand/50 outline-none text-gray-800"
                  >
                    <option value="">-- Select Bank or Telebirr --</option>
                    {bankAccounts.map(b => (
                      <option key={b.id} value={b.id}>{b.bank_name} ({b.account_number})</option>
                    ))}
                  </select>
                </div>
              )}
              {paymentMethod === 'CREDIT' && (
                <div className="animate-in fade-in slide-in-from-top-1 bg-red-50 p-3 rounded-xl border border-red-200 flex items-center justify-between gap-3 shadow-sm">
                  <label className="text-sm font-bold text-red-800 flex items-center shrink-0">
                    <Calendar className="w-4 h-4 mr-2" /> Due Date:
                  </label>
                  <input 
                    type="date" 
                    value={dueDate}
                    onChange={e => setDueDate(e.target.value)}
                    className="w-full p-2 bg-white border border-red-200 rounded-lg text-sm font-bold focus:ring-2 focus:ring-red-400 outline-none text-gray-900"
                  />
                </div>
              )}
            </div>

            {/* Summary & Action */}
            <div className="flex justify-between items-end mb-4 bg-gray-50 p-3 rounded-xl border border-gray-100">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-gray-500 uppercase">Total Items</span>
                <span className="text-sm font-black text-gray-800">{displayCartCount} Qty</span>
              </div>
              <div className="flex flex-col items-end">
                <span className="text-xs font-bold text-gray-500 uppercase">Grand Total</span>
                <span className="text-brand text-2xl font-black">{formatETB(totalAmount)}</span>
              </div>
            </div>

            <button 
              onClick={handleInitiateCheckout}
              disabled={cart.length === 0}
              className="w-full py-4 bg-brand hover:bg-brand-hover disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed text-white font-black text-lg rounded-xl shadow-lg hover:shadow-xl transition-all active:scale-[0.98] flex items-center justify-center shrink-0"
            >
              COMPLETE SALE
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}