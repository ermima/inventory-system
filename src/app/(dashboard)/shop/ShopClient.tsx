// src/app/(dashboard)/shop/ShopClient.tsx
'use client'

import { useState, useRef, useEffect, useMemo } from 'react'
import type { LucideIcon } from 'lucide-react'
import { InventoryItem, Customer, BankAccount, StoreLocation } from '@/types/database'
import { formatETB } from '@/utils/formatters'
import {
  Search, ShoppingCart, Plus, Minus, Trash2, CreditCard, Banknote, UserPlus,
  PackageX, Calendar, X, PieChart, ArrowRightLeft, CheckCircle2, Loader2,
  ChevronRight, Building2, Layers,
} from 'lucide-react'
import ConfirmModal from '@/components/ConfirmModal'
import { processCheckoutAction, quickAddCustomerAction } from './actions'
import { useRouter } from 'next/navigation'

/* -------------------------------------------------------------------------- */
/*  Types                                                                      */
/* -------------------------------------------------------------------------- */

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

// MIXED = Cash + Transfer + Credit in a single sale
type PaymentMethodType = 'CASH' | 'TRANSFER' | 'CREDIT' | 'PARTIAL_CREDIT' | 'SPLIT_PAY' | 'MIXED'

const PAYMENT_OPTIONS: {
  value: PaymentMethodType
  label: string
  icon: LucideIcon
  active: string
  idle: string
}[] = [
  { value: 'CASH', label: 'Cash', icon: Banknote,
    active: 'bg-brand text-white border-brand shadow-md',
    idle: 'bg-gray-50 text-gray-600 border-gray-200 hover:border-brand' },
  { value: 'TRANSFER', label: 'Transfer', icon: CreditCard,
    active: 'bg-brand text-white border-brand shadow-md',
    idle: 'bg-gray-50 text-gray-600 border-gray-200 hover:border-brand' },
  { value: 'CREDIT', label: 'Credit', icon: UserPlus,
    active: 'bg-red-600 text-white border-red-600 shadow-md',
    idle: 'bg-gray-50 text-gray-600 border-gray-200 hover:border-red-400' },
  { value: 'PARTIAL_CREDIT', label: 'Partial', icon: PieChart,
    active: 'bg-orange-500 text-white border-orange-500 shadow-md',
    idle: 'bg-orange-50/60 text-orange-700 border-orange-200 hover:bg-orange-100' },
  { value: 'SPLIT_PAY', label: 'Split', icon: ArrowRightLeft,
    active: 'bg-indigo-600 text-white border-indigo-600 shadow-md',
    idle: 'bg-indigo-50/60 text-indigo-700 border-indigo-200 hover:bg-indigo-100' },
  { value: 'MIXED', label: 'Mixed', icon: Layers,
    active: 'bg-teal-600 text-white border-teal-600 shadow-md',
    idle: 'bg-teal-50/60 text-teal-700 border-teal-200 hover:bg-teal-100' },
]

const PAYMENT_FULL_LABEL: Record<PaymentMethodType, string> = {
  CASH: 'Cash',
  TRANSFER: 'Transfer',
  CREDIT: 'Credit',
  PARTIAL_CREDIT: 'Partial Credit',
  SPLIT_PAY: 'Split Pay',
  MIXED: 'Cash + Transfer + Credit',
}

// Avoids floating point drift (e.g. 0.1 + 0.2) when comparing / sending money amounts
const round2 = (n: number) => Math.round(n * 100) / 100

/* -------------------------------------------------------------------------- */
/*  Small presentational helpers                                               */
/* -------------------------------------------------------------------------- */

function BankSelect({
  value, onChange, banks, placeholder, tone = 'gray',
}: {
  value: string
  onChange: (v: string) => void
  banks: BankAccount[]
  placeholder: string
  tone?: 'gray' | 'indigo' | 'orange' | 'teal'
}) {
  const border =
    tone === 'indigo' ? 'border-indigo-200'
      : tone === 'orange' ? 'border-orange-200'
      : tone === 'teal' ? 'border-teal-200'
      : 'border-gray-300'
  return (
    <div className="relative">
      <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`h-11 w-full appearance-none rounded-lg border bg-white pl-9 pr-3 text-base font-semibold text-gray-800 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 lg:h-10 lg:text-sm ${border}`}
      >
        <option value="">{placeholder}</option>
        {banks.map((b) => (
          <option key={b.id} value={b.id}>{b.bank_name}</option>
        ))}
      </select>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*  Main component                                                             */
/* -------------------------------------------------------------------------- */

export default function ShopClient({
  inventory, customers: initialCustomers, bankAccounts, stores, assignedStore, userRole,
}: ShopProps) {
  const router = useRouter()

  const [searchTerm, setSearchTerm] = useState('')
  const [adminSelectedStore, setAdminSelectedStore] = useState<string>('all')
  const [cart, setCart] = useState<CartItem[]>([])
  const [customersList, setCustomersList] = useState<Customer[]>(initialCustomers)
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)

  // Mobile cart drawer
  const [isCartOpen, setIsCartOpen] = useState(false)

  // Checkout state
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('CASH')
  const [selectedBank, setSelectedBank] = useState<string>('')
  const [dueDate, setDueDate] = useState<string>('')

  // Advanced split states
  const [splitCashAmount, setSplitCashAmount] = useState<string>('')
  const [partialPaidAmount, setPartialPaidAmount] = useState<string>('')
  const [partialBaseMethod, setPartialBaseMethod] = useState<'CASH' | 'TRANSFER'>('CASH')

  // Mixed (Cash + Transfer + Credit) states — credit is whatever remains
  const [mixedCashAmount, setMixedCashAmount] = useState<string>('')
  const [mixedTransferAmount, setMixedTransferAmount] = useState<string>('')

  // Customer picker
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [customerSearch, setCustomerSearch] = useState('')
  const dropdownRef = useRef<HTMLDivElement>(null)

  // Modals / feedback
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [validationAlert, setValidationAlert] = useState<{ isOpen: boolean; message: string }>({
    isOpen: false, message: '',
  })

  const [isAddCustomerOpen, setIsAddCustomerOpen] = useState(false)
  const [isAddingCustomer, setIsAddingCustomer] = useState(false)
  const [customerError, setCustomerError] = useState('')

  /* ------------------------------ side effects ----------------------------- */

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Lock page scroll behind the mobile cart drawer / customer modal
  useEffect(() => {
    if (!isCartOpen && !isAddCustomerOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [isCartOpen, isAddCustomerOpen])

  // Escape closes the top-most layer
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      if (isAddCustomerOpen) setIsAddCustomerOpen(false)
      else if (isCartOpen) setIsCartOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isAddCustomerOpen, isCartOpen])

  /* ------------------------------ derived data ----------------------------- */

  const storeNameById = useMemo(() => {
    const map = new Map<string, string>()
    stores.forEach((s) => map.set(s.id, s.name))
    return map
  }, [stores])

  const availableItems = useMemo(() => {
    const term = searchTerm.trim().toLowerCase()
    return inventory.filter((item) => {
      if (item.stock_quantity <= 0) return false
      if (userRole === 'ADMIN' && adminSelectedStore !== 'all' && item.store_id !== adminSelectedStore) return false
      return item.name.toLowerCase().includes(term) || item.code.toLowerCase().includes(term)
    })
  }, [inventory, searchTerm, adminSelectedStore, userRole])

  const cartQtyById = useMemo(() => {
    const map = new Map<string, number>()
    cart.forEach((c) => map.set(c.product.id, Number(c.quantity) || 0))
    return map
  }, [cart])

  const filteredCustomers = customersList.filter(
    (c) =>
      c.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
      (c.phone && c.phone.includes(customerSearch)),
  )

  const totalAmount = cart.reduce((sum, item) => sum + item.customPrice * (Number(item.quantity) || 0), 0)
  const totalCartCount = cart.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)
  const displayCartCount = Number(totalCartCount.toFixed(3))

  const splitCash = Number(splitCashAmount) || 0
  const partialPaid = Number(partialPaidAmount) || 0

  // Mixed: cash + transfer are typed in, credit is the remainder
  const mixedCash = Number(mixedCashAmount) || 0
  const mixedTransfer = Number(mixedTransferAmount) || 0
  const mixedPaidNow = round2(mixedCash + mixedTransfer)
  const mixedCredit = Math.max(0, round2(totalAmount - mixedPaidNow))
  const mixedOverAllocated = mixedPaidNow > 0 && mixedPaidNow >= round2(totalAmount)

  /* -------------------------------- cart ops ------------------------------- */

  const addToCart = (product: InventoryItem) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id)
      if (existing) {
        const currentQty = Number(existing.quantity) || 0
        if (currentQty >= product.stock_quantity) return prev
        let newQty = currentQty + 1
        if (newQty > product.stock_quantity) newQty = product.stock_quantity
        return prev.map((item) => (item.product.id === product.id ? { ...item, quantity: newQty } : item))
      }
      const initialQty = product.stock_quantity >= 1 ? 1 : product.stock_quantity
      return [...prev, { product, quantity: initialQty, customPrice: product.price }]
    })
  }

  const removeFromCart = (id: string) => setCart((prev) => prev.filter((i) => i.product.id !== id))

  const setExactQuantity = (id: string, val: string) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id !== id) return item
        let sanitized = val.replace(/[^0-9.]/g, '')
        const dotCount = (sanitized.match(/\./g) || []).length
        if (dotCount > 1) sanitized = sanitized.substring(0, sanitized.lastIndexOf('.'))
        if (sanitized === '') return { ...item, quantity: '' }
        if (sanitized === '.') return { ...item, quantity: '0.' }
        const numVal = parseFloat(sanitized)
        if (numVal > item.product.stock_quantity) return { ...item, quantity: item.product.stock_quantity.toString() }
        return { ...item, quantity: sanitized }
      }),
    )
  }

  const updateQuantity = (id: string, delta: number) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id !== id) return item
        const currentQty = Number(item.quantity) || 0
        const newQty = parseFloat((currentQty + delta).toFixed(3))
        if (newQty > 0 && newQty <= item.product.stock_quantity) return { ...item, quantity: newQty }
        if (newQty > item.product.stock_quantity) return { ...item, quantity: item.product.stock_quantity }
        return item
      }),
    )
  }

  const handleQuantityBlur = (id: string, currentQty: number | string) => {
    const qty = Number(currentQty)
    if (isNaN(qty) || qty <= 0) {
      removeFromCart(id)
    } else {
      setCart((prev) =>
        prev.map((item) =>
          item.product.id === id ? { ...item, quantity: Number(qty.toFixed(3)).toString() } : item,
        ),
      )
    }
  }

  const updateCustomPrice = (id: string, newPrice: string) => {
    setCart((prev) =>
      prev.map((item) => (item.product.id === id ? { ...item, customPrice: Number(newPrice) || 0 } : item)),
    )
  }

  const clearCart = () => {
    setCart([])
    setSelectedCustomer(null)
  }

  /* -------------------------------- checkout ------------------------------- */

  const handleInitiateCheckout = () => {
    const warn = (message: string) => setValidationAlert({ isOpen: true, message })

    if (!selectedCustomer) return warn('A Customer is REQUIRED to complete a sale.')
    if (cart.length === 0 || cart.some((item) => (Number(item.quantity) || 0) <= 0))
      return warn('Please ensure your cart has valid items.')

    if (paymentMethod === 'TRANSFER' && !selectedBank) return warn('Please select a registered Bank Account.')
    if (paymentMethod === 'CREDIT' && !dueDate) return warn('Due Date is REQUIRED for Credit sales.')

    if (paymentMethod === 'SPLIT_PAY') {
      if (splitCash <= 0 || splitCash >= totalAmount)
        return warn('Enter a valid Cash amount (must be greater than 0 and less than total).')
      if (!selectedBank) return warn('Please select a Bank for the Transfer portion.')
    }

    if (paymentMethod === 'PARTIAL_CREDIT') {
      if (partialPaid <= 0 || partialPaid >= totalAmount)
        return warn('Enter a valid paid amount (must be greater than 0 and less than total).')
      if (!dueDate) return warn('Due Date is REQUIRED for the Credit portion.')
      if (partialBaseMethod === 'TRANSFER' && !selectedBank)
        return warn('Please select a Bank for the Transfer portion.')
    }

    if (paymentMethod === 'MIXED') {
      if (mixedCash <= 0) return warn('Enter the Cash amount (must be greater than 0).')
      if (mixedTransfer <= 0) return warn('Enter the Transfer amount (must be greater than 0).')
      if (mixedPaidNow >= round2(totalAmount))
        return warn('Cash + Transfer must be less than the total, so a Credit balance remains.')
      if (!selectedBank) return warn('Please select a Bank for the Transfer portion.')
      if (!dueDate) return warn('Due Date is REQUIRED for the Credit portion.')
    }

    setIsConfirmOpen(true)
  }

  const executeCheckout = async () => {
    setIsProcessing(true)

    let cashAmount = 0
    let transferAmount = 0
    let creditAmount = 0
    let finalBankId: string | null = null
    let finalDueDate: string | null = null

    if (paymentMethod === 'CASH') {
      cashAmount = totalAmount
    } else if (paymentMethod === 'TRANSFER') {
      transferAmount = totalAmount
      finalBankId = selectedBank
    } else if (paymentMethod === 'CREDIT') {
      creditAmount = totalAmount
      finalDueDate = dueDate
    } else if (paymentMethod === 'SPLIT_PAY') {
      cashAmount = splitCash
      transferAmount = round2(totalAmount - cashAmount)
      finalBankId = selectedBank
    } else if (paymentMethod === 'PARTIAL_CREDIT') {
      creditAmount = round2(totalAmount - partialPaid)
      finalDueDate = dueDate
      if (partialBaseMethod === 'CASH') cashAmount = partialPaid
      if (partialBaseMethod === 'TRANSFER') {
        transferAmount = partialPaid
        finalBankId = selectedBank
      }
    } else if (paymentMethod === 'MIXED') {
      cashAmount = mixedCash
      transferAmount = mixedTransfer
      creditAmount = round2(totalAmount - mixedCash - mixedTransfer)
      finalBankId = selectedBank
      finalDueDate = dueDate
    }

    const result = await processCheckoutAction(
      totalAmount, cart, paymentMethod,
      finalBankId, selectedCustomer!.id, finalDueDate,
      { cashAmount, transferAmount, creditAmount },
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
      setSplitCashAmount('')
      setPartialPaidAmount('')
      setMixedCashAmount('')
      setMixedTransferAmount('')
      setIsProcessing(false)
      setIsConfirmOpen(false)
      setIsCartOpen(false)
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
      setCustomersList((prev) => [...prev, newCust])
      setSelectedCustomer(newCust)
      setCustomerSearch('')
      setIsAddCustomerOpen(false)
      setIsAddingCustomer(false)
    }
  }

  /* --------------------------------- render -------------------------------- */

  const inputCls =
    'h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-base text-gray-900 outline-none placeholder:text-gray-400 focus:border-brand focus:ring-2 focus:ring-brand/20 lg:h-10 lg:text-sm'

  const confirmMessage = (() => {
    const base = `Process checkout for ${formatETB(totalAmount)} via ${PAYMENT_FULL_LABEL[paymentMethod]}${
      selectedCustomer ? ` for ${selectedCustomer.name}` : ''
    }`
    if (paymentMethod === 'MIXED') {
      return `${base} (Cash ${formatETB(mixedCash)} + Transfer ${formatETB(mixedTransfer)} + Credit ${formatETB(mixedCredit)})?`
    }
    return `${base}?`
  })()

  return (
    <div className="relative">
      {/* ------------------------------ Toast ------------------------------ */}
      {successMessage && (
        <div className="fixed left-1/2 top-4 z-[100] flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-full border border-emerald-500/50 bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-2xl animate-in fade-in slide-in-from-top-4">
          <CheckCircle2 className="h-5 w-5 shrink-0" /> {successMessage}
        </div>
      )}

      {/* Confirm modals sit in their own stacking context so they always float above the mobile cart drawer */}
      <div className="relative z-[80]">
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
          title="Confirm Transaction"
          message={confirmMessage}
          confirmText="Complete Sale"
          cancelText="Cancel"
          type="warning"
          isLoading={isProcessing}
          onConfirm={executeCheckout}
          onCancel={() => setIsConfirmOpen(false)}
        />
      </div>

      {/* ------------------------ Quick-add customer modal ------------------------ */}
      {isAddCustomerOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setIsAddCustomerOpen(false) }}
        >
          <form
            onSubmit={handleQuickAddCustomer}
            className="shop-modal flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-w-md sm:rounded-2xl"
          >
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-gray-900">New Customer</h3>
                <p className="text-xs text-gray-500">Added and selected for this sale.</p>
              </div>
              <button type="button" onClick={() => setIsAddCustomerOpen(false)} aria-label="Close"
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 overflow-y-auto px-5 py-4">
              {customerError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {customerError}
                </p>
              )}
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-gray-600">Name *</span>
                <input name="name" required autoFocus className={inputCls} placeholder="Full name" />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-gray-600">Phone</span>
                <input name="phone" type="tel" inputMode="tel" className={inputCls} placeholder="09…" />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-gray-600">Email</span>
                <input name="email" type="email" className={inputCls} placeholder="Optional" />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-gray-600">Address</span>
                <input name="address" className={inputCls} placeholder="Optional" />
              </label>
            </div>

            <div className="flex gap-2 border-t border-gray-100 bg-gray-50 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <button type="button" onClick={() => setIsAddCustomerOpen(false)}
                className="h-11 flex-1 rounded-xl border border-gray-300 bg-white text-sm font-bold text-gray-700 hover:bg-gray-100">
                Cancel
              </button>
              <button type="submit" disabled={isAddingCustomer}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-brand text-sm font-bold text-white hover:bg-brand-hover disabled:opacity-60">
                {isAddingCustomer && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Customer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ============================ MAIN LAYOUT ============================ */}
      {/* Tune the 9.5rem offset if your dashboard header/page title is taller or shorter */}
      <div className="flex flex-col gap-4 pb-24 lg:h-[calc(100dvh-9.5rem)] lg:min-h-[34rem] lg:flex-row lg:pb-0">

        {/* --------------------------- PRODUCTS PANEL --------------------------- */}
        <section className="flex min-w-0 flex-1 flex-col rounded-2xl border border-gray-200 bg-white shadow-sm lg:overflow-hidden">
          <div className="flex shrink-0 flex-col gap-2 border-b border-gray-200 bg-gray-50 p-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                inputMode="search"
                placeholder="Search by name or code…"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="h-11 w-full rounded-xl border border-gray-300 bg-white pl-9 pr-10 text-base shadow-sm outline-none transition-all focus:border-brand focus:ring-2 focus:ring-brand/30 lg:h-10 lg:text-sm"
              />
              {searchTerm && (
                <button onClick={() => setSearchTerm('')} aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {userRole === 'ADMIN' && stores.length > 0 && (
              <select
                value={adminSelectedStore}
                onChange={(e) => setAdminSelectedStore(e.target.value)}
                className="h-11 rounded-xl border border-gray-300 bg-white px-3 text-base font-semibold text-gray-700 shadow-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/30 sm:w-48 lg:h-10 lg:text-sm"
              >
                <option value="all">All branches</option>
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            )}
          </div>

          <div className="custom-scrollbar bg-gray-50/50 p-3 sm:p-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            <p className="mb-3 text-xs font-semibold text-gray-500">
              {availableItems.length} item{availableItems.length === 1 ? '' : 's'} available
              {assignedStore && userRole !== 'ADMIN' ? ` · ${assignedStore.name}` : ''}
            </p>

            {availableItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center text-gray-400">
                <PackageX className="mb-3 h-12 w-12 text-gray-300" />
                <p className="font-bold text-gray-700">No items available</p>
                <p className="mt-1 text-xs">Try a different search or branch.</p>
              </div>
            ) : (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-3">
                {availableItems.map((item) => {
                  const inCart = cartQtyById.get(item.id) || 0
                  const maxed = inCart >= item.stock_quantity
                  const lowStock = item.stock_quantity <= 5
                  const storeName = userRole === 'ADMIN' && adminSelectedStore === 'all'
                    ? storeNameById.get(item.store_id as string)
                    : undefined
                  return (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => addToCart(item)}
                      disabled={maxed}
                      className={`group relative flex min-h-[7.5rem] flex-col justify-between gap-3 rounded-xl border bg-white p-3 text-left shadow-sm transition-all active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 ${
                        inCart > 0 ? 'border-brand ring-1 ring-brand/30' : 'border-gray-200 hover:border-brand hover:shadow-md'
                      }`}
                    >
                      {inCart > 0 && (
                        <span className="absolute -right-1.5 -top-1.5 flex h-6 min-w-[1.5rem] items-center justify-center rounded-full bg-brand px-1.5 text-[11px] font-black text-white ring-2 ring-white">
                          {Number(inCart.toFixed(3))}
                        </span>
                      )}
                      <span className="block">
                        <span className="mb-1.5 block w-max max-w-full truncate rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[10px] text-gray-500">
                          {item.code}
                        </span>
                        <span className="line-clamp-2 block text-sm font-bold leading-snug text-gray-900 group-hover:text-brand">
                          {item.name}
                        </span>
                        {storeName && (
                          <span className="mt-1 block truncate text-[10px] font-semibold text-gray-400">{storeName}</span>
                        )}
                      </span>
                      <span className="flex items-end justify-between gap-2 border-t border-gray-100 pt-2">
                        <span className="text-sm font-black text-gray-900">{formatETB(item.price)}</span>
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          lowStock ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-600'
                        }`}>
                          {item.stock_quantity} left
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </section>

        {/* ----------------------------- CART PANEL ----------------------------- */}
        {/* Mobile/tablet: full-screen drawer. Desktop (lg+): fixed side panel. */}
        <aside
          className={`${isCartOpen ? 'flex' : 'hidden'} shop-sheet fixed inset-0 z-[60] h-[100dvh] flex-col bg-white lg:static lg:z-auto lg:flex lg:h-full lg:w-[360px] lg:shrink-0 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-gray-200 lg:shadow-xl xl:w-[400px] 2xl:w-[440px]`}
          aria-label="Current sale"
        >
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between gap-2 bg-gray-900 px-4 py-3 text-white">
            <h2 className="flex items-center text-sm font-bold">
              <ShoppingCart className="mr-2 h-4 w-4 text-brand" />
              Current Sale
              {cart.length > 0 && (
                <span className="ml-2 rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-bold">{cart.length}</span>
              )}
            </h2>
            <div className="flex items-center gap-2">
              {cart.length > 0 && (
                <button onClick={clearCart}
                  className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-white/20">
                  Clear
                </button>
              )}
              <button onClick={() => setIsCartOpen(false)} aria-label="Close cart"
                className="rounded-lg bg-white/10 p-1.5 text-white hover:bg-white/20 lg:hidden">
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Customer selection */}
          <div ref={dropdownRef} className="relative z-20 shrink-0 border-b border-gray-100 bg-gray-50 px-3 py-2.5">
            {selectedCustomer ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-brand/20 bg-brand/5 px-3 py-2 shadow-sm">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-black uppercase text-white">
                    {selectedCustomer.name.slice(0, 1)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-brand">{selectedCustomer.name}</p>
                    {selectedCustomer.phone && (
                      <p className="truncate font-mono text-[11px] text-gray-500">{selectedCustomer.phone}</p>
                    )}
                  </div>
                </div>
                <button onClick={() => setSelectedCustomer(null)} aria-label="Remove customer"
                  className="shrink-0 rounded-lg p-2 text-red-400 hover:bg-red-50 hover:text-red-600">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <>
                <div className="flex gap-2">
                  <div className="flex h-11 flex-1 items-center rounded-xl border border-gray-300 bg-white px-3 shadow-sm transition-all focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20 lg:h-10">
                    <Search className="mr-2 h-4 w-4 shrink-0 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Select customer (name / phone)…"
                      value={customerSearch}
                      onChange={(e) => { setCustomerSearch(e.target.value); setIsDropdownOpen(true) }}
                      onFocus={() => setIsDropdownOpen(true)}
                      onClick={() => setIsDropdownOpen(true)}
                      className="w-full min-w-0 bg-transparent text-base outline-none lg:text-sm"
                    />
                  </div>
                  <button
                    onClick={() => { setCustomerError(''); setIsAddCustomerOpen(true) }}
                    className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-brand px-3 text-xs font-bold text-white shadow-sm hover:bg-brand-hover lg:h-10"
                    aria-label="Add new customer"
                  >
                    <UserPlus className="h-4 w-4" /> <span className="hidden sm:inline">New</span>
                  </button>
                </div>

                {isDropdownOpen && (
                  <div className="absolute inset-x-3 top-full z-30 mt-1 max-h-56 overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-xl">
                    {filteredCustomers.length === 0 ? (
                      <div className="p-4 text-center text-xs text-gray-500">
                        No matching customers.
                        <button
                          onClick={() => { setIsDropdownOpen(false); setCustomerError(''); setIsAddCustomerOpen(true) }}
                          className="mt-2 block w-full font-bold text-brand hover:underline"
                        >
                          + Add new customer
                        </button>
                      </div>
                    ) : (
                      filteredCustomers.map((c) => (
                        <div
                          key={c.id}
                          onMouseDown={(e) => {
                            e.preventDefault()
                            setSelectedCustomer(c)
                            setIsDropdownOpen(false)
                          }}
                          className="group flex cursor-pointer items-center justify-between gap-2 border-b border-gray-50 px-3 py-3 last:border-0 hover:bg-brand/5 lg:py-2.5"
                        >
                          <span className="truncate text-sm font-bold text-gray-800 group-hover:text-brand">{c.name}</span>
                          <span className="shrink-0 font-mono text-[11px] text-gray-400">{c.phone}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Cart items — the ONLY flexible/scrolling region, so the footer can never be pushed off-screen */}
          <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto bg-gray-50/60 p-3">
            {cart.length === 0 ? (
              <div className="flex h-full min-h-[8rem] flex-col items-center justify-center text-gray-400">
                <ShoppingCart className="mb-2 h-10 w-10 opacity-50" />
                <p className="text-sm font-semibold text-gray-500">Cart is empty</p>
                <p className="mt-0.5 text-xs">Tap a product to add it.</p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {cart.map((item) => {
                  const qtyNum = Number(item.quantity) || 0
                  const priceChanged = item.customPrice !== item.product.price
                  return (
                    <li key={item.product.id} className="rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
                      {/* Name + remove */}
                      <div className="flex items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 text-sm font-bold leading-snug text-gray-900">{item.product.name}</p>
                          <p className="mt-0.5 text-[11px] text-gray-500">
                            <span className="font-mono">{item.product.code}</span> · {item.product.stock_quantity} in stock
                          </p>
                        </div>
                        <button onClick={() => removeFromCart(item.product.id)} aria-label={`Remove ${item.product.name}`}
                          className="-mr-1 -mt-1 shrink-0 rounded-lg p-2 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      {/* Qty + price */}
                      <div className="mt-3 flex items-end justify-between gap-3">
                        <div>
                          <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-gray-400">Qty</p>
                          <div className="flex h-10 items-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
                            <button onClick={() => updateQuantity(item.product.id, -1)} aria-label="Decrease quantity"
                              className="flex h-full w-10 items-center justify-center text-gray-600 transition-colors hover:bg-gray-200 active:bg-gray-300">
                              <Minus className="h-4 w-4" />
                            </button>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={item.quantity}
                              onChange={(e) => setExactQuantity(item.product.id, e.target.value)}
                              onBlur={() => handleQuantityBlur(item.product.id, item.quantity)}
                              onFocus={(e) => e.currentTarget.select()}
                              className="h-full w-14 border-x border-gray-200 bg-white text-center text-base font-bold outline-none focus:bg-brand/5 lg:text-sm"
                            />
                            <button onClick={() => updateQuantity(item.product.id, 1)} aria-label="Increase quantity"
                              disabled={qtyNum >= item.product.stock_quantity}
                              className="flex h-full w-10 items-center justify-center text-gray-600 transition-colors hover:bg-gray-200 active:bg-gray-300 disabled:opacity-40">
                              <Plus className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        <div className="min-w-0">
                          <p className="mb-1 text-right text-[10px] font-bold uppercase tracking-wide text-gray-400">Unit price</p>
                          <div className="flex h-10 items-center rounded-lg border border-gray-200 bg-gray-50 px-2.5 focus-within:border-brand focus-within:ring-1 focus-within:ring-brand">
                            <span className="mr-1.5 text-[10px] font-bold text-gray-400">ETB</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              min="0"
                              step="any"
                              value={item.customPrice === 0 ? '' : item.customPrice}
                              onChange={(e) => updateCustomPrice(item.product.id, e.target.value)}
                              onFocus={(e) => e.currentTarget.select()}
                              className="w-20 bg-transparent text-right text-base font-black text-brand outline-none lg:text-sm"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Subtotal */}
                      <div className="mt-3 flex items-center justify-between border-t border-dashed border-gray-200 pt-2">
                        <span className="text-[11px] font-semibold text-gray-500">
                          Subtotal
                          {priceChanged && (
                            <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
                              list {formatETB(item.product.price)}
                            </span>
                          )}
                        </span>
                        <span className="text-sm font-black text-gray-900">{formatETB(item.customPrice * qtyNum)}</span>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {/* ------------------------ Payment & checkout footer ------------------------ */}
          <div className="relative z-10 shrink-0 border-t border-gray-200 bg-white shadow-[0_-10px_20px_-10px_rgba(0,0,0,0.08)]">
            {/* Payment method selector (3 x 2 grid so all six methods fit) */}
            <div className="grid grid-cols-3 gap-1.5 px-3 pt-3">
              {PAYMENT_OPTIONS.map(({ value, label, icon: Icon, active, idle }) => (
                <button
                  key={value}
                  onClick={() => setPaymentMethod(value)}
                  aria-pressed={paymentMethod === value}
                  className={`flex h-10 items-center justify-center gap-1.5 rounded-lg border text-[11px] font-bold transition-all sm:text-xs ${
                    paymentMethod === value ? active : idle
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {label}
                </button>
              ))}
            </div>

            {/* Method-specific inputs (scrolls on its own if the screen is very short) */}
            {paymentMethod !== 'CASH' && (
              <div className="custom-scrollbar max-h-[30dvh] overflow-y-auto px-3 pt-2.5">
                {paymentMethod === 'TRANSFER' && (
                  <BankSelect value={selectedBank} onChange={setSelectedBank} banks={bankAccounts}
                    placeholder="Select bank account…" />
                )}

                {paymentMethod === 'CREDIT' && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 p-2">
                    <label htmlFor="credit-due" className="flex items-center text-xs font-bold text-red-800">
                      <Calendar className="mr-1.5 h-4 w-4" /> Due date
                    </label>
                    <input id="credit-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)}
                      className="h-10 rounded-md border border-red-200 bg-white px-2 text-base font-bold outline-none lg:text-sm" />
                  </div>
                )}

                {paymentMethod === 'SPLIT_PAY' && (
                  <div className="space-y-2 rounded-lg border border-indigo-100 bg-indigo-50 p-2.5">
                    <div className="flex items-end gap-3">
                      <div className="flex-1">
                        <label className="mb-1 block text-[10px] font-black uppercase text-indigo-700">Cash paid</label>
                        <input type="number" inputMode="decimal" min="0" placeholder="ETB" value={splitCashAmount}
                          onChange={(e) => setSplitCashAmount(e.target.value)}
                          className="h-11 w-full rounded-md border border-indigo-200 bg-white px-2.5 text-base font-bold outline-none focus:ring-2 focus:ring-indigo-200 lg:h-10 lg:text-sm" />
                      </div>
                      <div className="flex-1 text-right">
                        <span className="mb-1 block text-[10px] font-bold uppercase text-gray-500">Transfer part</span>
                        <span className="block text-base font-black text-indigo-700">
                          {formatETB(Math.max(0, totalAmount - splitCash))}
                        </span>
                      </div>
                    </div>
                    <BankSelect value={selectedBank} onChange={setSelectedBank} banks={bankAccounts}
                      placeholder="Bank for transfer part…" tone="indigo" />
                  </div>
                )}

                {paymentMethod === 'PARTIAL_CREDIT' && (
                  <div className="space-y-2 rounded-lg border border-orange-100 bg-orange-50 p-2.5">
                    <div className="flex gap-1 rounded-md border border-orange-200 bg-white p-0.5">
                      {(['CASH', 'TRANSFER'] as const).map((m) => (
                        <button key={m} onClick={() => setPartialBaseMethod(m)}
                          className={`h-9 flex-1 rounded text-xs font-bold ${
                            partialBaseMethod === m ? 'bg-orange-500 text-white' : 'text-gray-500'
                          }`}>
                          Paid by {m === 'CASH' ? 'cash' : 'transfer'}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-end gap-3">
                      <div className="flex-1">
                        <label className="mb-1 block text-[10px] font-black uppercase text-orange-700">Amount paid</label>
                        <input type="number" inputMode="decimal" min="0" placeholder="ETB" value={partialPaidAmount}
                          onChange={(e) => setPartialPaidAmount(e.target.value)}
                          className="h-11 w-full rounded-md border border-orange-200 bg-white px-2.5 text-base font-bold outline-none focus:ring-2 focus:ring-orange-200 lg:h-10 lg:text-sm" />
                      </div>
                      <div className="flex-1 text-right">
                        <span className="mb-1 block text-[10px] font-bold uppercase text-gray-500">Credit owed</span>
                        <span className="block text-base font-black text-red-600">
                          {formatETB(Math.max(0, totalAmount - partialPaid))}
                        </span>
                      </div>
                    </div>
                    {partialBaseMethod === 'TRANSFER' && (
                      <BankSelect value={selectedBank} onChange={setSelectedBank} banks={bankAccounts}
                        placeholder="Select bank account…" tone="orange" />
                    )}
                    <div className="flex items-center justify-between gap-2 rounded-md border border-orange-200 bg-white p-1.5 pl-2.5">
                      <label htmlFor="partial-due" className="text-xs font-bold text-orange-800">Due date</label>
                      <input id="partial-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)}
                        className="h-9 rounded px-1 text-base font-bold outline-none lg:text-sm" />
                    </div>
                  </div>
                )}

                {/* ---------------- MIXED: Cash + Transfer + Credit ---------------- */}
                {paymentMethod === 'MIXED' && (
                  <div className="space-y-2 rounded-lg border border-teal-100 bg-teal-50 p-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[10px] font-black uppercase text-teal-700">Cash paid</label>
                        <input type="number" inputMode="decimal" min="0" placeholder="ETB" value={mixedCashAmount}
                          onChange={(e) => setMixedCashAmount(e.target.value)}
                          className="h-11 w-full rounded-md border border-teal-200 bg-white px-2.5 text-base font-bold outline-none focus:ring-2 focus:ring-teal-200 lg:h-10 lg:text-sm" />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] font-black uppercase text-teal-700">Transfer paid</label>
                        <input type="number" inputMode="decimal" min="0" placeholder="ETB" value={mixedTransferAmount}
                          onChange={(e) => setMixedTransferAmount(e.target.value)}
                          className="h-11 w-full rounded-md border border-teal-200 bg-white px-2.5 text-base font-bold outline-none focus:ring-2 focus:ring-teal-200 lg:h-10 lg:text-sm" />
                      </div>
                    </div>

                    <BankSelect value={selectedBank} onChange={setSelectedBank} banks={bankAccounts}
                      placeholder="Bank for transfer part…" tone="teal" />

                    <div className="flex items-center justify-between gap-2 rounded-md border border-red-200 bg-white px-2.5 py-2">
                      <span className="text-[10px] font-bold uppercase text-gray-500">Credit owed (remaining)</span>
                      <span className="text-base font-black text-red-600">{formatETB(mixedCredit)}</span>
                    </div>

                    {mixedOverAllocated && (
                      <p className="text-[11px] font-semibold text-red-600">
                        Cash + Transfer must be less than the total so a Credit balance remains.
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 rounded-md border border-teal-200 bg-white p-1.5 pl-2.5">
                      <label htmlFor="mixed-due" className="text-xs font-bold text-teal-800">Credit due date</label>
                      <input id="mixed-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)}
                        className="h-9 rounded px-1 text-base font-bold outline-none lg:text-sm" />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Total + action — always visible */}
            <div className="px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
              <div className="mb-2.5 flex items-end justify-between gap-3 rounded-xl bg-gray-900 px-4 py-3">
                <div>
                  <p className="mb-1 text-[10px] font-bold uppercase leading-none text-gray-400">Total due</p>
                  <p className="text-xl font-black leading-none text-white">{formatETB(totalAmount)}</p>
                </div>
                <div className="text-right">
                  <p className="mb-1 text-[10px] font-bold uppercase leading-none text-gray-400">Items</p>
                  <p className="text-sm font-bold leading-none text-gray-200">{displayCartCount}</p>
                </div>
              </div>

              <button
                onClick={handleInitiateCheckout}
                disabled={cart.length === 0 || isProcessing}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand text-sm font-black text-white shadow-lg transition-all hover:bg-brand-hover active:scale-[0.98] disabled:bg-gray-200 disabled:text-gray-400 disabled:shadow-none"
              >
                {isProcessing ? <Loader2 className="h-5 w-5 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />}
                COMPLETE SALE
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* ------------------- Mobile floating "View cart" bar ------------------- */}
      {cart.length > 0 && !isCartOpen && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 bg-gradient-to-t from-white via-white/90 to-transparent p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
          <button
            onClick={() => setIsCartOpen(true)}
            className="pointer-events-auto mx-auto flex h-14 w-full max-w-xl items-center justify-between rounded-2xl bg-gray-900 px-4 text-white shadow-2xl active:scale-[0.98]"
          >
            <span className="flex items-center gap-3">
              <span className="relative">
                <ShoppingCart className="h-6 w-6" />
                <span className="absolute -right-2 -top-2 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-brand px-1 text-[10px] font-black">
                  {cart.length}
                </span>
              </span>
              <span className="text-sm font-bold">View cart</span>
            </span>
            <span className="flex items-center gap-1 text-base font-black">
              {formatETB(totalAmount)} <ChevronRight className="h-5 w-5 text-gray-400" />
            </span>
          </button>
        </div>
      )}

      {/* Scrollbar + small animations */}
      <style dangerouslySetInnerHTML={{ __html: `
        .custom-scrollbar::-webkit-scrollbar { width: 6px; height: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background-color: #cbd5e1; border-radius: 10px; }
        .custom-scrollbar { overscroll-behavior: contain; }
        @keyframes shop-sheet-up { from { transform: translateY(24px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        @media (max-width: 1023px) { .shop-sheet { animation: shop-sheet-up .22s ease-out; } }
        .shop-modal { animation: shop-sheet-up .2s ease-out; }
        @media (prefers-reduced-motion: reduce) { .shop-sheet, .shop-modal { animation: none; } }
      `}} />
    </div>
  )
}