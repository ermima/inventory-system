// src/app/(dashboard)/items/itemFilters.ts
// Pure helpers for the items list (no React, no database): filtering, sorting and counting.

export const LOW_STOCK_LIMIT = 10 // fewer than this in stock = "low stock"
export const PAGE_SIZE = 50 // rows shown before "Show more"

export type StatusFilter = 'all' | 'low' | 'out' | 'below_cost' | 'archived'

export type SortKey =
  | 'newest'
  | 'name_asc'
  | 'name_desc'
  | 'code_asc'
  | 'stock_asc'
  | 'stock_desc'
  | 'price_desc'
  | 'price_asc'

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'name_asc', label: 'Name A–Z' },
  { value: 'name_desc', label: 'Name Z–A' },
  { value: 'code_asc', label: 'Code A–Z' },
  { value: 'stock_asc', label: 'Stock: low to high' },
  { value: 'stock_desc', label: 'Stock: high to low' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'price_asc', label: 'Price: low to high' },
]

/** The few fields the list needs; your InventoryItem already has all of them. */
export interface FilterableItem {
  id: string
  code: string
  name: string
  type?: string | null
  price: number
  cost_price: number
  stock_quantity: number
  store_id?: string | null
  is_active?: boolean // false = archived
  created_at?: string | null
  stores?: { name: string } | null
}

export interface ItemScope {
  search: string
  storeId: string // 'all' or a store id
  type: string // 'all' or a category name
}

export const isArchived = (item: FilterableItem) => item.is_active === false
export const isOutOfStock = (item: FilterableItem) => Number(item.stock_quantity) <= 0
export const isLowStock = (item: FilterableItem) => Number(item.stock_quantity) < LOW_STOCK_LIMIT
export const isBelowCost = (item: FilterableItem) => Number(item.price) < Number(item.cost_price)

/**
 * Status chips. Every chip except "archived" looks at ACTIVE items only,
 * so an archived item never shows up as "low stock".
 * "low" includes items that are out of stock.
 */
export function matchesStatus(item: FilterableItem, status: StatusFilter): boolean {
  if (status === 'archived') return isArchived(item)
  if (isArchived(item)) return false

  switch (status) {
    case 'low':
      return isLowStock(item)
    case 'out':
      return isOutOfStock(item)
    case 'below_cost':
      return isBelowCost(item)
    default:
      return true
  }
}

/**
 * Branch + category + search (everything except the status chip).
 * Search is multi-word: "sam gal" finds "Samsung Galaxy"; every word must match
 * somewhere in code, name, category or branch name.
 */
export function matchesScope(item: FilterableItem, scope: ItemScope): boolean {
  if (scope.storeId !== 'all' && item.store_id !== scope.storeId) return false
  if (scope.type !== 'all' && (item.type ?? '').trim() !== scope.type) return false

  const tokens = scope.search.toLowerCase().split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return true

  const haystack = [item.code, item.name, item.type, item.stores?.name]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()

  return tokens.every((token) => haystack.includes(token))
}

/** How many items each status chip would show (for the numbers on the chips). */
export function countByStatus(items: FilterableItem[]): Record<StatusFilter, number> {
  const counts: Record<StatusFilter, number> = { all: 0, low: 0, out: 0, below_cost: 0, archived: 0 }

  for (const item of items) {
    if (isArchived(item)) {
      counts.archived += 1
      continue
    }
    counts.all += 1
    if (isLowStock(item)) counts.low += 1
    if (isOutOfStock(item)) counts.out += 1
    if (isBelowCost(item)) counts.below_cost += 1
  }

  return counts
}

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })

/** Category names for the dropdown, limited to the chosen branch. */
export function getTypeOptions(items: FilterableItem[], storeId: string): string[] {
  const types = new Set<string>()
  for (const item of items) {
    if (storeId !== 'all' && item.store_id !== storeId) continue
    const type = (item.type ?? '').trim()
    if (type) types.add(type)
  }
  return [...types].sort(collator.compare)
}

const time = (value?: string | null) => (value ? Date.parse(value) || 0 : 0)

/** Returns a new, sorted array. Ties keep their original order. */
export function sortItems<T extends FilterableItem>(items: T[], sort: SortKey): T[] {
  const compare = (a: T, b: T): number => {
    switch (sort) {
      case 'name_asc':
        return collator.compare(a.name, b.name)
      case 'name_desc':
        return collator.compare(b.name, a.name)
      case 'code_asc':
        return collator.compare(a.code, b.code)
      case 'stock_asc':
        return Number(a.stock_quantity) - Number(b.stock_quantity)
      case 'stock_desc':
        return Number(b.stock_quantity) - Number(a.stock_quantity)
      case 'price_desc':
        return Number(b.price) - Number(a.price)
      case 'price_asc':
        return Number(a.price) - Number(b.price)
      default:
        return time(b.created_at) - time(a.created_at) // newest first
    }
  }

  return items
    .map((item, index) => ({ item, index }))
    .sort((x, y) => compare(x.item, y.item) || x.index - y.index)
    .map(({ item }) => item)
}

/** Stock value of the listed items (negative stock counts as 0). */
export function summarize(items: FilterableItem[]): { costValue: number; sellValue: number } {
  let costValue = 0
  let sellValue = 0

  for (const item of items) {
    const qty = Math.max(0, Number(item.stock_quantity) || 0)
    costValue += qty * (Number(item.cost_price) || 0)
    sellValue += qty * (Number(item.price) || 0)
  }

  return { costValue, sellValue }
}

/** One "Add Stock" event, as shown in the item's history. */
export interface RestockRecord {
  id: string
  created_at: string
  quantity_added: number
  stock_before: number
  stock_after: number
  cost_price: number
  selling_price: number
  previous_cost_price: number | null
  previous_selling_price: number | null
  created_by_email: string | null
}