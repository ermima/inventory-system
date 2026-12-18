// src/app/(dashboard)/items/ItemsClient.tsx
'use client'

import { useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { InventoryItem, StoreLocation } from '@/types/database'
import { formatETB } from '@/utils/formatters'
import {
  Plus, Search, Trash2, Edit, Eye, MapPin, Building2, X, AlertCircle, RotateCcw, CheckCircle2, Eraser,
  Archive, ArrowUpDown, Tag, PackagePlus, History,
} from 'lucide-react'
import { addItem, updateItem, deleteItem, restoreItem, restockItem, getItemRestocks, clearArchivedItems } from './actions'
import ConfirmModal from '@/components/ConfirmModal'
import {
  LOW_STOCK_LIMIT,
  PAGE_SIZE,
  SORT_OPTIONS,
  countByStatus,
  getTypeOptions,
  isArchived,
  isBelowCost,
  matchesScope,
  matchesStatus,
  sortItems,
  summarize,
} from './itemFilters'
import type { RestockRecord, SortKey, StatusFilter } from './itemFilters'

// Status chips above the list (the numbers on them come from countByStatus)
const STATUS_CHIPS: { key: StatusFilter; label: string; hint: string; badge: string }[] = [
  { key: 'all', label: 'All items', hint: 'Every active item', badge: 'bg-gray-100 text-gray-700' },
  {
    key: 'low',
    label: 'Low stock',
    hint: `Fewer than ${LOW_STOCK_LIMIT} in stock (includes items that are out of stock)`,
    badge: 'bg-amber-100 text-amber-800',
  },
  { key: 'out', label: 'Out of stock', hint: 'Stock is 0', badge: 'bg-red-100 text-red-700' },
  {
    key: 'below_cost',
    label: 'Below cost',
    hint: 'Selling price is lower than the cost price',
    badge: 'bg-red-100 text-red-700',
  },
  {
    key: 'archived',
    label: 'Archived',
    hint: 'Items removed from active inventory',
    badge: 'bg-gray-200 text-gray-700',
  },
]

const filterSelectClass =
  'w-full sm:w-auto rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-sm font-bold text-gray-800 outline-none focus:border-brand'

// created_at / updated_at may or may not be in your InventoryItem type.
type ItemWithMeta = InventoryItem & {
  created_at?: string | null
  updated_at?: string | null
  is_active?: boolean // false = archived
}

interface ItemsClientProps {
  initialItems: InventoryItem[]
  stores: StoreLocation[]
  assignedStore: StoreLocation | null
  userRole: string
}

const inputClass =
  'w-full p-2 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none'

const formatQty = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2))

const formatDate = (value?: string | null) => {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
}

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
/* ------------------------------------------------------------------ */

function Modal({
  title,
  onClose,
  children,
  maxWidth = 'max-w-2xl',
}: {
  title: string
  onClose: () => void
  children: ReactNode
  maxWidth?: string
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`bg-white rounded-xl shadow-xl w-full ${maxWidth} max-h-[90vh] overflow-y-auto animate-in zoom-in-95 duration-200`}
      >
        <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center bg-gray-50 sticky top-0 z-10">
          <h3 className="text-lg font-bold text-gray-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-gray-400 hover:text-gray-600 p-1"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

function StockBadge({ quantity }: { quantity: number }) {
  if (quantity <= 0) {
    return (
      <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-red-100 text-red-700">Out of stock</span>
    )
  }

  const low = quantity < LOW_STOCK_LIMIT
  return (
    <span
      className={`px-2.5 py-1 rounded-md text-xs font-bold ${
        low ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-700'
      }`}
    >
      {formatQty(quantity)} in stock{low ? ' · low' : ''}
    </span>
  )
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="bg-gray-50 rounded-lg border border-gray-100 p-3">
      <dt className="text-xs font-semibold uppercase tracking-wide text-gray-500">{label}</dt>
      <dd className="mt-1 text-sm font-medium text-gray-900 break-words">{children}</dd>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Restock history (inside the detail modal)                           */
/* ------------------------------------------------------------------ */

function RestockHistory({ itemId, unit }: { itemId: string; unit: string }) {
  const [records, setRecords] = useState<RestockRecord[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setRecords(null)
    setError('')
    getItemRestocks(itemId)
      .then((result) => {
        if (cancelled) return
        if (result.error) setError(result.error)
        else setRecords(result.records ?? [])
      })
      .catch(() => {
        if (!cancelled) setError('Network error. Could not load the restock history.')
      })
    return () => {
      cancelled = true
    }
  }, [itemId])

  const totalAdded = (records ?? []).reduce((sum, r) => sum + r.quantity_added, 0)

  // "ETB 12.00" and, when the price changed in that restock, "(was ETB 10.00)"
  const priceCell = (now: number, before: number | null) => (
    <>
      {formatETB(now)}
      {before !== null && before !== now && (
        <span className="block text-[11px] font-normal text-gray-400">was {formatETB(before)}</span>
      )}
    </>
  )

  return (
    <section className="mt-6" aria-label="Restock history">
      <div className="flex items-center justify-between">
        <h5 className="flex items-center gap-1.5 text-sm font-bold text-gray-900">
          <History className="h-4 w-4 text-brand" /> Restock history
        </h5>
        {records && records.length > 0 && (
          <span className="text-xs text-gray-500">
            {records.length} restock{records.length === 1 ? '' : 's'} · {formatQty(totalAdded)} {unit} added in total
          </span>
        )}
      </div>

      <div className="mt-2 rounded-lg border border-gray-200 overflow-hidden">
        {error ? (
          <p role="alert" className="p-3 text-sm text-red-600 bg-red-50">{error}</p>
        ) : records === null ? (
          <div role="status" aria-busy="true" className="p-3 space-y-2 animate-pulse">
            <span className="sr-only">Loading restock history...</span>
            <div className="h-4 w-full rounded bg-gray-200" />
            <div className="h-4 w-5/6 rounded bg-gray-100" />
            <div className="h-4 w-4/6 rounded bg-gray-100" />
          </div>
        ) : records.length === 0 ? (
          <p className="p-4 text-sm text-gray-500 text-center">
            No restocks recorded yet. Every time you use <strong>Add Stock</strong> it will be listed here.
          </p>
        ) : (
          <div className="max-h-64 overflow-auto">
            <table className="w-full text-left text-xs text-gray-600 whitespace-nowrap">
              <thead className="bg-gray-50 text-gray-500 sticky top-0">
                <tr>
                  <th className="px-3 py-2 font-semibold">When</th>
                  <th className="px-3 py-2 font-semibold text-right">Added</th>
                  <th className="px-3 py-2 font-semibold text-right">Stock after</th>
                  <th className="px-3 py-2 font-semibold text-right">Cost price</th>
                  <th className="px-3 py-2 font-semibold text-right">Selling price</th>
                  <th className="px-3 py-2 font-semibold">By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {records.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2">{formatDate(r.created_at)}</td>
                    <td className="px-3 py-2 text-right font-bold text-emerald-700">+{formatQty(r.quantity_added)}</td>
                    <td className="px-3 py-2 text-right">{formatQty(r.stock_after)}</td>
                    <td className="px-3 py-2 text-right font-semibold text-gray-900">
                      {priceCell(r.cost_price, r.previous_cost_price)}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold text-gray-900">
                      {priceCell(r.selling_price, r.previous_selling_price)}
                    </td>
                    <td className="px-3 py-2 max-w-[10rem] truncate" title={r.created_by_email ?? undefined}>
                      {r.created_by_email ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Detail modal                                                        */
/* ------------------------------------------------------------------ */

function ItemDetailModal({
  item,
  store,
  onClose,
  onEdit,
  onRestock,
}: {
  item: ItemWithMeta
  store: StoreLocation | undefined
  onClose: () => void
  onEdit: () => void
  onRestock: () => void
}) {
  const profitPerUnit = item.price - item.cost_price
  const margin = item.price > 0 ? (profitPerUnit / item.price) * 100 : null

  return (
    <Modal title="Item Details" onClose={onClose}>
      <div className="p-6">
        <div className="mb-5">
          <h4 className="text-xl font-bold text-gray-900">{item.name}</h4>
          <p className="text-sm text-brand font-mono mt-1">{item.code}</p>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <DetailRow label="Branch / Store">
            {item.stores?.name ?? store?.name ?? <span className="italic text-gray-400">Unassigned</span>}
          </DetailRow>
          <DetailRow label="Location">{store?.location || '—'}</DetailRow>
          <DetailRow label="Type / Category">{item.type}</DetailRow>
          <DetailRow label="Unit">{item.unit}</DetailRow>
          <DetailRow label="Cost Price">{formatETB(item.cost_price)}</DetailRow>
          <DetailRow label="Selling Price">{formatETB(item.price)}</DetailRow>
          <DetailRow label="Profit per Unit">
            <span className={profitPerUnit < 0 ? 'text-red-600' : 'text-green-700'}>
              {formatETB(profitPerUnit)}
              {margin !== null && ` (${margin.toFixed(1)}% margin)`}
            </span>
          </DetailRow>
          <DetailRow label="Stock">
            <StockBadge quantity={item.stock_quantity} />
          </DetailRow>
          <DetailRow label="Stock Value (at cost)">
            {formatETB(item.stock_quantity * item.cost_price)}
          </DetailRow>
          <DetailRow label="Stock Value (at selling price)">
            {formatETB(item.stock_quantity * item.price)}
          </DetailRow>
          <DetailRow label="Status">
            {item.is_active === false ? (
              <span className="text-gray-500">Archived (hidden from sales)</span>
            ) : (
              <span className="text-green-700">Active</span>
            )}
          </DetailRow>
          <DetailRow label="Created">{formatDate(item.created_at)}</DetailRow>
          <DetailRow label="Last Updated">{formatDate(item.updated_at)}</DetailRow>
        </dl>

        <RestockHistory itemId={item.id} unit={item.unit} />

        <div className="mt-8 flex justify-end gap-3 pt-4 border-t border-gray-100">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors font-medium"
          >
            Close
          </button>
          {item.is_active !== false && (
            <button
              type="button"
              onClick={onRestock}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold shadow-sm flex items-center"
            >
              <PackagePlus className="h-4 w-4 mr-1.5" /> Add Stock
            </button>
          )}
          <button
            type="button"
            onClick={onEdit}
            className="px-5 py-2 bg-brand hover:bg-brand-hover text-white rounded-lg font-bold shadow-sm flex items-center"
          >
            <Edit className="h-4 w-4 mr-1.5" /> Edit Item
          </button>
        </div>
      </div>
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
/* Add / Edit form modal                                               */
/* ------------------------------------------------------------------ */

function ItemFormModal({
  item,
  stores,
  assignedStore,
  canChooseStore,
  isSubmitting,
  error,
  onSubmit,
  onClose,
}: {
  item: ItemWithMeta | null // null = add mode
  stores: StoreLocation[]
  assignedStore: StoreLocation | null
  canChooseStore: boolean
  isSubmitting: boolean
  error: string
  onSubmit: (e: FormEvent<HTMLFormElement>) => void
  onClose: () => void
}) {
  const isEdit = item !== null

  return (
    <Modal title={isEdit ? 'Edit Inventory Item' : 'Add New Inventory Item'} onClose={onClose}>
      <form onSubmit={onSubmit} className="p-6">
        {error && (
          <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Item Code *</label>
            <input
              required
              name="code"
              type="text"
              placeholder="e.g. ITM-001"
              defaultValue={item?.code ?? ''}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Item Name *</label>
            <input
              required
              name="name"
              type="text"
              placeholder="e.g. Samsung Galaxy"
              defaultValue={item?.name ?? ''}
              className={inputClass}
            />
          </div>

          {canChooseStore ? (
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Assign to Branch / Store *
              </label>
              <select
                required
                name="store_id"
                defaultValue={item?.store_id ?? ''}
                className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none bg-white"
              >
                <option value="">-- Select Store Branch --</option>
                {stores.map((store) => (
                  <option key={store.id} value={store.id}>
                    {store.name} ({store.location})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="md:col-span-2 bg-gray-50 p-3 rounded-lg border border-gray-200 flex items-center">
              <MapPin className="w-4 h-4 text-brand mr-2" />
              <span className="text-sm font-bold text-gray-700">
                {isEdit ? 'Branch' : 'Item will be added to'}: {assignedStore?.name}
              </span>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Type/Category *</label>
            <input
              required
              name="type"
              type="text"
              placeholder="e.g. Electronics"
              defaultValue={item?.type ?? ''}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Unit *</label>
            <input
              required
              name="unit"
              type="text"
              placeholder="e.g. Pcs, Kg"
              defaultValue={item?.unit ?? ''}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Cost Price (ETB) *</label>
            <input
              required
              name="cost_price"
              type="number"
              step="any"
              min="0"
              defaultValue={item?.cost_price ?? ''}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Selling Price (ETB) *</label>
            <input
              required
              name="price"
              type="number"
              step="any"
              min="0"
              defaultValue={item?.price ?? ''}
              className={inputClass}
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {isEdit ? 'Stock Quantity *' : 'Initial Stock Quantity *'}
            </label>
            <input
              required
              name="stock_quantity"
              type="number"
              step="any"
              min="0"
              defaultValue={item?.stock_quantity ?? ''}
              className={inputClass}
            />
          </div>
        </div>

        <div className="mt-8 flex justify-end gap-3 pt-4 border-t border-gray-100">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors font-medium"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2 bg-brand hover:bg-brand-hover text-white rounded-lg font-bold shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isSubmitting ? 'Saving...' : isEdit ? 'Update Item' : 'Save Item'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
/* Restock modal (add stock to an existing item)                       */
/* ------------------------------------------------------------------ */

const QUICK_ADD = [5, 10, 25, 50, 100]

function RestockModal({
  item,
  isSubmitting,
  error,
  onSubmit,
  onClose,
}: {
  item: ItemWithMeta
  isSubmitting: boolean
  error: string
  onSubmit: (e: FormEvent<HTMLFormElement>) => void
  onClose: () => void
}) {
  const [qty, setQty] = useState('')
  const [cost, setCost] = useState(String(item.cost_price))
  const [price, setPrice] = useState(String(item.price))

  const add = Number(qty)
  const validAdd = qty.trim() !== '' && Number.isFinite(add) && add > 0
  const newStock = validAdd ? Math.round((item.stock_quantity + add) * 1e6) / 1e6 : null

  const costNum = Number(cost)
  const priceNum = Number(price)
  const costChanged = cost.trim() !== '' && Number.isFinite(costNum) && costNum !== item.cost_price
  const priceChanged = price.trim() !== '' && Number.isFinite(priceNum) && priceNum !== item.price
  const effectiveCost = costChanged ? costNum : item.cost_price
  const effectivePrice = priceChanged ? priceNum : item.price
  const belowCost = effectivePrice < effectiveCost
  const profit = effectivePrice - effectiveCost
  const margin = effectivePrice > 0 ? (profit / effectivePrice) * 100 : null

  return (
    <Modal title="Add Stock" onClose={onClose} maxWidth="max-w-lg">
      <form onSubmit={onSubmit} className="p-6">
        {error && (
          <div role="alert" className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="mb-5">
          <h4 className="text-lg font-bold text-gray-900">{item.name}</h4>
          <p className="text-sm text-brand font-mono mt-0.5">{item.code}</p>
          <div className="mt-2 flex items-center gap-2 text-sm text-gray-600">
            Current stock: <StockBadge quantity={item.stock_quantity} />
          </div>
        </div>

        <div>
          <label htmlFor="restock-qty" className="block text-sm font-medium text-gray-700 mb-1">
            Quantity to add ({item.unit}) *
          </label>
          <input
            id="restock-qty"
            name="add_quantity"
            type="number"
            step="any"
            min="0"
            required
            autoFocus
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            placeholder="e.g. 20"
            className={inputClass}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            {QUICK_ADD.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setQty(String((validAdd ? add : 0) + n))}
                className="px-2.5 py-1 text-xs font-bold rounded-full border border-gray-200 text-gray-600 hover:border-emerald-500 hover:text-emerald-700"
              >
                +{n}
              </button>
            ))}
          </div>
        </div>

        <div
          aria-live="polite"
          className={`mt-4 rounded-lg border p-3 text-sm ${
            newStock === null ? 'border-gray-200 bg-gray-50 text-gray-500' : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {newStock === null ? (
            'Enter a quantity to see the new stock.'
          ) : (
            <>
              {formatQty(item.stock_quantity)} + {formatQty(add)} = <strong>{formatQty(newStock)} {item.unit}</strong> in stock
            </>
          )}
        </div>

        <div className="mt-5 border-t border-gray-100 pt-4">
          <p className="text-sm font-medium text-gray-700">
            Prices <span className="font-normal text-gray-400">(optional: change only if the new delivery has a different price)</span>
          </p>
          <div className="mt-2 grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="restock-cost" className="block text-xs text-gray-500 mb-1">Cost price (ETB)</label>
              <input
                id="restock-cost"
                name={costChanged ? 'cost_price' : undefined}
                type="number"
                step="any"
                min="0"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="restock-price" className="block text-xs text-gray-500 mb-1">Selling price (ETB)</label>
              <input
                id="restock-price"
                name={priceChanged ? 'price' : undefined}
                type="number"
                step="any"
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          {(costChanged || priceChanged) && (
            <p className="mt-2 text-xs text-gray-500">
              {costChanged && <>Cost {formatETB(item.cost_price)} → <strong>{formatETB(costNum)}</strong>. </>}
              {priceChanged && <>Selling {formatETB(item.price)} → <strong>{formatETB(priceNum)}</strong>. </>}
              The new price applies to all of this item&apos;s stock, not only the new units.
            </p>
          )}
          <p className={`mt-2 text-xs ${belowCost ? 'text-red-600 font-semibold' : 'text-gray-500'}`}>
            {belowCost
              ? `Warning: selling price is lower than the cost price (${formatETB(profit)} per ${item.unit}).`
              : `Profit per ${item.unit}: ${formatETB(profit)}${margin !== null ? ` (${margin.toFixed(1)}% margin)` : ''}`}
          </p>
        </div>

        <div className="mt-8 flex justify-end gap-3 pt-4 border-t border-gray-100">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors font-medium"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || !validAdd}
            className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold shadow-sm flex items-center disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <PackagePlus className="h-4 w-4 mr-1.5" />
            {isSubmitting ? 'Adding...' : 'Add Stock'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */

export default function ItemsClient({
  initialItems,
  stores,
  assignedStore,
  userRole,
}: ItemsClientProps) {
  const [items, setItems] = useState<ItemWithMeta[]>(initialItems)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedStoreFilter, setSelectedStoreFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [sortKey, setSortKey] = useState<SortKey>('newest')
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE)

  // Admins, and managers without an assigned branch, choose the branch themselves.
  const canChooseStore = userRole === 'ADMIN' || !assignedStore

  // Modal states
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<ItemWithMeta | null>(null)
  const [viewingItem, setViewingItem] = useState<ItemWithMeta | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formError, setFormError] = useState('')

  // Restock (add stock to an existing item)
  const [restockingItem, setRestockingItem] = useState<ItemWithMeta | null>(null)
  const [isRestocking, setIsRestocking] = useState(false)
  const [restockError, setRestockError] = useState('')

  // Delete states
  const [itemToDelete, setItemToDelete] = useState<ItemWithMeta | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Page level error (e.g. delete refused by the database)
  const [pageError, setPageError] = useState('')
  const [pageNotice, setPageNotice] = useState('')

  // Archived (soft-deleted) items
  const [restoringId, setRestoringId] = useState<string | null>(null)

  // Admin-only: permanently remove all archived items
  const [isClearArchivedOpen, setIsClearArchivedOpen] = useState(false)
  const [isClearingArchived, setIsClearingArchived] = useState(false)

  // The branch filter only applies to people who can choose a branch
  const storeScope = canChooseStore ? selectedStoreFilter : 'all'

  // Category options for the chosen branch; a category that no longer exists falls back to "all"
  const typeOptions = useMemo(() => getTypeOptions(items, storeScope), [items, storeScope])
  const effectiveType =
    typeFilter !== 'all' && !typeOptions.includes(typeFilter) ? 'all' : typeFilter

  // 1) branch + category + search   2) status chip   3) sort
  const scopedItems = useMemo(
    () =>
      items.filter((item) =>
        matchesScope(item, { search: searchTerm, storeId: storeScope, type: effectiveType })
      ),
    [items, searchTerm, storeScope, effectiveType]
  )
  const counts = useMemo(() => countByStatus(scopedItems), [scopedItems])
  const filteredItems = useMemo(
    () => sortItems(scopedItems.filter((item) => matchesStatus(item, statusFilter)), sortKey),
    [scopedItems, statusFilter, sortKey]
  )
  const summary = useMemo(() => summarize(filteredItems), [filteredItems])
  const visibleItems = filteredItems.slice(0, visibleLimit)
  const remaining = filteredItems.length - visibleItems.length

  // ALL archived items (not only the filtered ones): this is what "Clear archived" deletes
  const archivedTotal = useMemo(() => items.filter(isArchived).length, [items])

  const hasActiveFilters =
    searchTerm.trim() !== '' ||
    statusFilter !== 'all' ||
    effectiveType !== 'all' ||
    storeScope !== 'all'

  // Back to the first page whenever the list changes
  useEffect(() => {
    setVisibleLimit(PAGE_SIZE)
  }, [searchTerm, storeScope, effectiveType, statusFilter, sortKey])

  function clearFilters() {
    setSearchTerm('')
    setSelectedStoreFilter('all')
    setTypeFilter('all')
    setStatusFilter('all')
  }

  const emptyMessage = (() => {
    if (items.length === 0) return 'No items yet. Click "Add New Item" to create the first one.'
    if (searchTerm.trim()) return `No items match "${searchTerm.trim()}" with the current filters.`
    switch (statusFilter) {
      case 'archived':
        return 'No archived items.'
      case 'low':
        return 'No low-stock items. Everything is well stocked.'
      case 'out':
        return 'No items are out of stock.'
      case 'below_cost':
        return 'No items are priced below their cost.'
      default:
        return 'No items found.'
    }
  })()

  function openAdd() {
    setFormError('')
    setEditingItem(null)
    setIsAddOpen(true)
  }

  function openEdit(item: ItemWithMeta) {
    setFormError('')
    setViewingItem(null)
    setEditingItem(item)
  }

  function closeForm() {
    if (isSubmitting) return
    setIsAddOpen(false)
    setEditingItem(null)
    setFormError('')
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setIsSubmitting(true)
    setFormError('')

    const formData = new FormData(e.currentTarget)
    if (!canChooseStore && assignedStore) {
      formData.set('store_id', assignedStore.id)
    }

    try {
      const result = editingItem
        ? await updateItem(editingItem.id, formData)
        : await addItem(formData)

      if (result.error || !result.item) {
        setFormError(result.error ?? 'Something went wrong. Please try again.')
        return
      }

      const saved = result.item as ItemWithMeta
      setItems((prev) =>
        editingItem
          ? prev.map((i) => (i.id === saved.id ? saved : i))
          : [saved, ...prev]
      )
      setIsAddOpen(false)
      setEditingItem(null)
    } catch {
      setFormError('Network error. Please check your connection and try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  function openRestock(item: ItemWithMeta) {
    setRestockError('')
    setViewingItem(null)
    setRestockingItem(item)
  }

  function closeRestock() {
    if (isRestocking) return
    setRestockingItem(null)
    setRestockError('')
  }

  async function handleRestock(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!restockingItem) return
    const target = restockingItem
    setIsRestocking(true)
    setRestockError('')

    try {
      const result = await restockItem(target.id, new FormData(e.currentTarget))
      if (result.error || !result.item) {
        setRestockError(result.error ?? 'Something went wrong. Please try again.')
        return
      }

      const saved = result.item as ItemWithMeta
      setItems((prev) => prev.map((i) => (i.id === saved.id ? saved : i)))
      setRestockingItem(null)
      setPageError(
        result.historyWarning
          ? `The stock was added, but the restock history could not be saved: ${result.historyWarning}`
          : ''
      )
      setPageNotice(
        `Added ${formatQty(result.added ?? 0)} ${target.unit} to "${target.name}". Stock is now ${formatQty(saved.stock_quantity)}.`
      )
    } catch {
      setRestockError('Network error. The stock was not changed.')
    } finally {
      setIsRestocking(false)
    }
  }

  async function confirmDelete() {
    if (!itemToDelete) return
    const target = itemToDelete
    setIsDeleting(true)
    setPageError('')
    setPageNotice('')

    try {
      const result = await deleteItem(target.id)
      if (result.error) {
        // Do NOT remove the row: nothing was deleted or archived.
        setPageError(result.error)
      } else if (result.archived) {
        // Item has sales history, so it was archived instead of deleted.
        setItems((prev) => prev.map((i) => (i.id === target.id ? { ...i, is_active: false } : i)))
        setPageNotice(
          `"${target.name}" has sales history, so it was archived instead of deleted. Old receipts are unchanged. You can restore it from the "Archived" filter.`
        )
      } else {
        setItems((prev) => prev.filter((i) => i.id !== target.id))
        setPageNotice(`"${target.name}" was deleted.`)
      }
    } catch {
      setPageError('Network error. The item was not deleted.')
    } finally {
      setIsDeleting(false)
      setItemToDelete(null)
    }
  }

  async function handleRestore(item: ItemWithMeta) {
    setRestoringId(item.id)
    setPageError('')
    setPageNotice('')

    try {
      const result = await restoreItem(item.id)
      if (result.error) {
        setPageError(result.error)
      } else {
        setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, is_active: true } : i)))
        setPageNotice(`"${item.name}" was restored.`)
      }
    } catch {
      setPageError('Network error. The item was not restored.')
    } finally {
      setRestoringId(null)
    }
  }

  async function handleClearArchived() {
    setIsClearingArchived(true)
    setPageError('')
    setPageNotice('')

    try {
      const result = await clearArchivedItems()

      // Items that were really deleted leave the list, even if a later one failed
      const removed = new Set(result.deletedIds ?? [])
      if (removed.size > 0) setItems((prev) => prev.filter((i) => !removed.has(i.id)))

      if (result.error) {
        setPageError(result.error)
        return
      }

      const deleted = result.deleted ?? 0
      const kept = result.kept ?? 0
      setPageNotice(
        `${deleted} archived item${deleted === 1 ? '' : 's'} permanently deleted.` +
          (kept > 0
            ? ` ${kept} item${kept === 1 ? '' : 's'} ${
                kept === 1 ? 'was' : 'were'
              } kept because ${kept === 1 ? 'it is' : 'they are'} still linked to other records (for example past receipts). ` +
              `${kept === 1 ? 'It stays' : 'They stay'} archived: hidden from the shop and the item list, so nobody can sell ${
                kept === 1 ? 'it' : 'them'
              }. Past receipts are not affected.`
            : '')
      )
    } catch {
      setPageError('Network error. Nothing was deleted.')
    } finally {
      setIsClearingArchived(false)
      setIsClearArchivedOpen(false)
    }
  }

  // Row actions: used by both the desktop table and the phone cards.
  // (Bigger tap targets on phones: p-2, back to p-1 on desktop.)
  function renderActions(item: ItemWithMeta) {
    return (
      <>
        <button
          type="button"
          title="View details"
          aria-label={`View ${item.name}`}
          onClick={() => setViewingItem(item)}
          className="text-gray-400 hover:text-blue-600 transition-colors p-2 md:p-1"
        >
          <Eye className="h-5 w-5 inline" />
        </button>
        {item.is_active === false ? (
          <button
            type="button"
            title="Restore item"
            aria-label={`Restore ${item.name}`}
            disabled={restoringId === item.id}
            onClick={() => handleRestore(item)}
            className="text-gray-500 hover:text-emerald-600 transition-colors p-2 md:p-1 disabled:opacity-50"
          >
            <RotateCcw className="h-5 w-5 inline" />
          </button>
        ) : (
          <>
            <button
              type="button"
              title="Add stock"
              aria-label={`Add stock to ${item.name}`}
              onClick={() => openRestock(item)}
              className={`transition-colors p-2 md:p-1 rounded-md ${
                item.stock_quantity < LOW_STOCK_LIMIT
                  ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                  : 'text-gray-400 hover:text-emerald-600'
              }`}
            >
              <PackagePlus className="h-5 w-5 inline" />
            </button>
            <button
              type="button"
              title="Edit item"
              aria-label={`Edit ${item.name}`}
              onClick={() => openEdit(item)}
              className="text-gray-400 hover:text-brand transition-colors p-2 md:p-1"
            >
              <Edit className="h-5 w-5 inline" />
            </button>
            <button
              type="button"
              title="Delete item"
              aria-label={`Delete ${item.name}`}
              onClick={() => setItemToDelete(item)}
              className="text-gray-400 hover:text-red-500 transition-colors p-2 md:p-1"
            >
              <Trash2 className="h-5 w-5 inline" />
            </button>
          </>
        )}
      </>
    )
  }

  const viewingStore = viewingItem
    ? stores.find((s) => s.id === viewingItem.store_id) ?? undefined
    : undefined

  return (
    <div className="space-y-6">
      <ConfirmModal
        isOpen={!!itemToDelete}
        title="Delete Item"
        message={`Delete "${itemToDelete?.name ?? 'this item'}"? If it has never been sold it is removed permanently. If it appears in past sales, it is archived instead so your receipts stay correct.`}
        confirmText="Yes, Delete"
        cancelText="Cancel"
        type="danger"
        isLoading={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setItemToDelete(null)}
      />

      {pageError && (
        <div
          role="alert"
          className="flex items-start gap-3 p-4 bg-red-50 text-red-700 text-sm rounded-xl border border-red-100"
        >
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <p className="flex-1">{pageError}</p>
          <button
            type="button"
            onClick={() => setPageError('')}
            aria-label="Dismiss"
            className="text-red-400 hover:text-red-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <ConfirmModal
        isOpen={isClearArchivedOpen}
        title="Clear Archived Items"
        message={`Permanently delete all ${archivedTotal} archived item${archivedTotal === 1 ? '' : 's'}${userRole === 'ADMIN' || !assignedStore ? ' (all branches)' : ` of ${assignedStore.name}`}? Past receipts keep the item's name, code and cost, so your sales history and reports stay correct. Items that are still linked to other records cannot be removed and will stay archived. The codes of the deleted items become free to use again. This cannot be undone.`}
        confirmText="Yes, Clear Archived"
        cancelText="Cancel"
        type="danger"
        isLoading={isClearingArchived}
        onConfirm={handleClearArchived}
        onCancel={() => setIsClearArchivedOpen(false)}
      />

      {pageNotice && (
        <div
          role="status"
          className="flex items-start gap-3 p-4 bg-emerald-50 text-emerald-800 text-sm rounded-xl border border-emerald-100"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
          <p className="flex-1">{pageNotice}</p>
          <button
            type="button"
            onClick={() => setPageNotice('')}
            aria-label="Dismiss"
            className="text-emerald-500 hover:text-emerald-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Search, filters & actions */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1 w-full lg:max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              aria-label="Search items"
              placeholder="Search code, name, category or branch..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setSearchTerm('')
              }}
              className="w-full pl-10 pr-9 py-2 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none text-sm"
            />
            {searchTerm && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 lg:ml-auto">
            {canChooseStore && (
              <div className="flex items-center gap-1.5">
                <Building2 className="h-4 w-4 text-brand shrink-0" />
                <select
                  aria-label="Filter by branch"
                  value={selectedStoreFilter}
                  onChange={(e) => setSelectedStoreFilter(e.target.value)}
                  className={filterSelectClass}
                >
                  <option value="all">All Branches</option>
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {!canChooseStore && assignedStore && (
              <div className="shrink-0 flex items-center gap-1.5 bg-brand-light text-brand px-3 py-2 rounded-lg border border-brand/20 text-sm font-bold justify-center">
                <MapPin className="w-4 h-4 shrink-0" />
                <span>{assignedStore.name}</span>
              </div>
            )}

            {typeOptions.length > 1 && (
              <div className="flex items-center gap-1.5">
                <Tag className="h-4 w-4 text-brand shrink-0" />
                <select
                  aria-label="Filter by category"
                  value={effectiveType}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className={filterSelectClass}
                >
                  <option value="all">All Categories</option>
                  {typeOptions.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center gap-1.5">
              <ArrowUpDown className="h-4 w-4 text-brand shrink-0" />
              <select
                aria-label="Sort items"
                value={sortKey}
                onChange={(e) => setSortKey(e.target.value as SortKey)}
                className={filterSelectClass}
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={openAdd}
              className="w-full sm:w-auto bg-brand hover:bg-brand-hover text-white px-5 py-2 rounded-lg font-bold transition-colors shadow-sm flex items-center justify-center shrink-0"
            >
              <Plus className="h-5 w-5 mr-1.5" /> Add New Item
            </button>
          </div>
        </div>

        {/* Status chips with live counts */}
        <div role="group" aria-label="Filter by status" className="flex items-center gap-2 overflow-x-auto pb-1">
          {STATUS_CHIPS.map((chip) => {
            const active = statusFilter === chip.key
            return (
              <button
                key={chip.key}
                type="button"
                aria-pressed={active}
                title={chip.hint}
                onClick={() => setStatusFilter(chip.key)}
                className={`shrink-0 inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-brand text-white border-brand shadow-sm'
                    : 'bg-white text-gray-700 border-gray-300 hover:border-gray-400 hover:bg-gray-50'
                }`}
              >
                {chip.label}
                <span
                  className={`min-w-[1.5rem] px-1.5 py-0.5 rounded-full text-xs font-bold text-center ${
                    active ? 'bg-white/25 text-white' : chip.badge
                  }`}
                >
                  {counts[chip.key]}
                </span>
              </button>
            )
          })}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 text-sm font-semibold text-gray-500 hover:text-gray-800"
            >
              <X className="h-4 w-4" /> Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Archived view: explanation + admin-only clean-up */}
      {statusFilter === 'archived' && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-700">
          <Archive className="h-5 w-5 text-gray-500 shrink-0" />
          <p className="flex-1">
            These items were removed from your active inventory and cannot be sold. Past receipts that used them are unchanged.
            Use the restore button to bring an item back, or &quot;Clear all archived&quot; to remove them for good.
          </p>
          {(userRole === 'ADMIN' || userRole === 'MANAGER') && archivedTotal > 0 && (
            <button
              type="button"
              onClick={() => setIsClearArchivedOpen(true)}
              className="shrink-0 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50 text-sm font-bold transition-colors"
            >
              <Eraser className="h-4 w-4" /> Clear all archived ({archivedTotal})
            </button>
          )}
        </div>
      )}

      {/* Result summary */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-1 text-xs text-gray-500">
        <p>
          Showing <strong className="text-gray-700">{visibleItems.length}</strong> of{' '}
          <strong className="text-gray-700">{filteredItems.length}</strong> item
          {filteredItems.length === 1 ? '' : 's'}
        </p>
        {statusFilter !== 'archived' && filteredItems.length > 0 && (
          <p>
            Stock value: <strong className="text-gray-700">{formatETB(summary.costValue)}</strong> at cost ·{' '}
            <strong className="text-gray-700">{formatETB(summary.sellValue)}</strong> at selling price
          </p>
        )}
      </div>

      {/* Data Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        {/* Phones: one card per item, so price, stock and the action buttons are always visible */}
        <div className="md:hidden divide-y divide-gray-100">
          {filteredItems.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-gray-500">
              <p>{emptyMessage}</p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-2 text-sm font-semibold text-brand hover:underline"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            visibleItems.map((item) => (
              <div
                key={item.id}
                className={`p-4 ${item.is_active === false ? 'bg-gray-50/60 opacity-80' : ''}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold text-gray-900 break-words">
                      {item.name}
                      {item.is_active === false && (
                        <span className="ml-2 align-middle bg-gray-200 text-gray-600 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase">
                          Archived
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-brand font-mono mt-0.5">{item.code}</p>
                  </div>
                  <StockBadge quantity={item.stock_quantity} />
                </div>

                <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-gray-400">Selling price</p>
                    <p className="font-bold text-gray-900">{formatETB(item.price)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-gray-400">Cost price</p>
                    <p className="text-gray-700">{formatETB(item.cost_price)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-gray-400">Type &amp; unit</p>
                    <p className="text-gray-700 break-words">
                      {item.type} · {item.unit}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-gray-400">Branch</p>
                    <p className="text-gray-700 break-words">{item.stores?.name ?? 'Unassigned'}</p>
                  </div>
                </div>

                {!isArchived(item) && isBelowCost(item) && (
                  <span className="mt-2 inline-block bg-red-100 text-red-700 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase">
                    Below cost
                  </span>
                )}

                <div className="mt-3 flex items-center justify-end gap-1 border-t border-gray-100 pt-2">
                  {renderActions(item)}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Tablet / desktop: the full table */}
        <div className="hidden md:block overflow-x-auto">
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
                  <td colSpan={6} className="px-6 py-10 text-center text-gray-500">
                    <p>{emptyMessage}</p>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="mt-2 text-sm font-semibold text-brand hover:underline"
                      >
                        Clear filters
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                visibleItems.map((item) => (
                  <tr
                    key={item.id}
                    className={`hover:bg-gray-50/50 transition-colors ${
                      item.is_active === false ? 'bg-gray-50/60 opacity-70' : ''
                    }`}
                  >
                    <td className="px-6 py-4">
                      <p className="font-bold text-gray-900">
                        {item.name}
                        {item.is_active === false && (
                          <span className="ml-2 align-middle bg-gray-200 text-gray-600 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase">
                            Archived
                          </span>
                        )}
                      </p>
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
                      {!isArchived(item) && isBelowCost(item) && (
                        <span
                          title="Selling price is lower than the cost price"
                          className="mt-1 inline-block bg-red-100 text-red-700 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase"
                        >
                          Below cost
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <StockBadge quantity={item.stock_quantity} />
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      {renderActions(item)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {remaining > 0 && (
          <div className="border-t border-gray-100 bg-gray-50 p-3 text-center">
            <button
              type="button"
              onClick={() => setVisibleLimit((n) => n + PAGE_SIZE)}
              className="text-sm font-bold text-brand hover:underline"
            >
              Show more ({remaining} remaining)
            </button>
          </div>
        )}
      </div>

      {/* View details */}
      {viewingItem && (
        <ItemDetailModal
          item={viewingItem}
          store={viewingStore}
          onClose={() => setViewingItem(null)}
          onEdit={() => openEdit(viewingItem)}
          onRestock={() => openRestock(viewingItem)}
        />
      )}

      {/* Add stock to an existing item (key resets the form per item) */}
      {restockingItem && (
        <RestockModal
          key={restockingItem.id}
          item={restockingItem}
          isSubmitting={isRestocking}
          error={restockError}
          onSubmit={handleRestock}
          onClose={closeRestock}
        />
      )}

      {/* Add / Edit form (key resets the uncontrolled inputs per item) */}
      {(isAddOpen || editingItem) && (
        <ItemFormModal
          key={editingItem?.id ?? 'new'}
          item={editingItem}
          stores={stores}
          assignedStore={assignedStore}
          canChooseStore={canChooseStore}
          isSubmitting={isSubmitting}
          error={formError}
          onSubmit={handleSubmit}
          onClose={closeForm}
        />
      )}
    </div>
  )
}