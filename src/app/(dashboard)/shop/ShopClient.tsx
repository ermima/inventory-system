// src/app/(dashboard)/shop/ShopClient.tsx
'use client'

import { useState } from 'react'
import { InventoryItem } from '@/types/database'
import { formatETB } from '@/utils/formatters'
import { Search, ShoppingCart, Plus, Minus, Trash2 } from 'lucide-react'
import ConfirmModal from '@/components/ConfirmModal'
import { processCheckoutAction } from './actions'
import { useRouter } from 'next/navigation'

interface CartItem {
  product: InventoryItem;
  quantity: number;
}

export default function ShopClient({ inventory }: { inventory: InventoryItem[] }) {
  const router = useRouter()
  const [searchTerm, setSearchTerm] = useState('')
  const [cart, setCart] = useState<CartItem[]>([])
  
  // Modal states
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')

  const availableItems = inventory.filter(item => 
    item.stock_quantity > 0 &&
    (item.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
     item.code.toLowerCase().includes(searchTerm.toLowerCase()))
  )

  const addToCart = (product: InventoryItem) => {
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id)
      if (existing) {
        if (existing.quantity >= product.stock_quantity) return prev
        return prev.map(item => item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item)
      }
      return [...prev, { product, quantity: 1 }]
    })
  }

  const updateQuantity = (id: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.product.id === id) {
        const newQty = item.quantity + delta
        if (newQty > 0 && newQty <= item.product.stock_quantity) {
          return { ...item, quantity: newQty }
        }
      }
      return item
    }))
  }

  const totalAmount = cart.reduce((sum, item) => sum + (item.product.price * item.quantity), 0)

  // Execute the database checkout
  const executeCheckout = async () => {
    setIsProcessing(true)
    const result = await processCheckoutAction(totalAmount, cart)
    
    if (result.error) {
      alert(`Checkout failed: ${result.error}`)
      setIsProcessing(false)
      setIsConfirmOpen(false)
    } else {
      setCart([])
      setIsProcessing(false)
      setIsConfirmOpen(false)
      setSuccessMessage('Sale completed successfully!')
      
      // Clear success message after 3 seconds
      setTimeout(() => setSuccessMessage(''), 3000)
      router.refresh()
    }
  }

  return (
    <div className="flex flex-col lg:flex-row gap-6 h-[calc(100vh-10rem)] relative">
      
      {/* Toast Notification */}
      {successMessage && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 bg-green-500 text-white px-6 py-3 rounded-lg shadow-lg font-medium animate-in slide-in-from-top-5">
          {successMessage}
        </div>
      )}

      {/* Reusable Confirm Modal */}
      <ConfirmModal 
        isOpen={isConfirmOpen}
        title="Complete Sale?"
        message={`Are you sure you want to process this checkout? The total amount is ${formatETB(totalAmount)}.`}
        confirmText="Yes, Complete Sale"
        cancelText="Cancel"
        type="warning"
        isLoading={isProcessing}
        onConfirm={executeCheckout}
        onCancel={() => setIsConfirmOpen(false)}
      />

      {/* LEFT SIDE: Products Grid */}
      <div className="flex-1 flex flex-col bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-200 bg-gray-50/50">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input 
              type="text" 
              placeholder="Search items to sell..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none shadow-sm"
            />
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
            {availableItems.length === 0 ? (
              <div className="col-span-full text-center text-gray-500 py-12">No items available in stock.</div>
            ) : (
              availableItems.map(item => (
                <div 
                  key={item.id} 
                  onClick={() => addToCart(item)}
                  className="border border-gray-200 rounded-xl p-4 cursor-pointer hover:border-brand hover:shadow-md transition-all active:scale-95 bg-white group flex flex-col"
                >
                  <div className="text-xs text-gray-400 mb-1">{item.code}</div>
                  <h3 className="font-bold text-gray-900 leading-tight mb-2 group-hover:text-brand flex-1">{item.name}</h3>
                  <div className="flex justify-between items-end mt-4">
                    <span className="font-bold text-gray-900">{formatETB(item.price)}</span>
                    <span className="text-xs font-medium px-2 py-1 bg-brand-light text-brand rounded-md">Stock: {item.stock_quantity}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* RIGHT SIDE: Cart / POS Receipt */}
      <div className="w-full lg:w-[400px] flex flex-col bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-200 bg-gray-900 text-white flex justify-between items-center">
          <h2 className="font-bold flex items-center"><ShoppingCart className="mr-2 h-5 w-5" /> Current Sale</h2>
          <span className="bg-white/20 px-2 py-1 rounded text-sm font-medium">{cart.length} items</span>
        </div>

        <div className="flex-1 overflow-y-auto">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-gray-400 p-8 text-center">
              <ShoppingCart className="h-12 w-12 mb-3 opacity-20" />
              <p>Cart is empty. Click on items to add them.</p>
            </div>
          ) : (
            <ul className="divide-y divide-gray-100">
              {cart.map(item => (
                <li key={item.product.id} className="p-4 hover:bg-gray-50">
                  <div className="flex justify-between mb-2">
                    <span className="font-semibold text-gray-900 line-clamp-1 mr-2">{item.product.name}</span>
                    <span className="font-bold whitespace-nowrap">{formatETB(item.product.price * item.quantity)}</span>
                  </div>
                  <div className="flex justify-between items-center mt-3">
                    <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden bg-white shadow-sm">
                      <button onClick={() => updateQuantity(item.product.id, -1)} className="p-1.5 hover:bg-gray-100 text-gray-600"><Minus className="h-4 w-4" /></button>
                      <span className="w-10 text-center text-sm font-bold">{item.quantity}</span>
                      <button onClick={() => updateQuantity(item.product.id, 1)} className="p-1.5 hover:bg-gray-100 text-gray-600"><Plus className="h-4 w-4" /></button>
                    </div>
                    <button onClick={() => setCart(prev => prev.filter(i => i.product.id !== item.product.id))} className="text-red-400 hover:text-red-600 p-2 hover:bg-red-50 rounded-lg transition-colors">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="p-4 border-t border-gray-200 bg-gray-50 space-y-4">
          <div className="flex justify-between text-lg font-bold text-gray-900">
            <span>Total:</span>
            <span className="text-brand">{formatETB(totalAmount)}</span>
          </div>
          <button 
            onClick={() => setIsConfirmOpen(true)}
            disabled={cart.length === 0}
            className="w-full py-3.5 bg-brand hover:bg-brand-hover disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-bold rounded-lg shadow-sm transition-colors text-lg flex items-center justify-center"
          >
            Complete Sale
          </button>
        </div>
      </div>
    </div>
  )
}